package com.nexus.browser.features.browser

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.database.Cursor
import android.webkit.MimeTypeMap
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import java.util.Locale

data class NexusDownload(
    val id: Long,
    val title: String,
    val status: Int,
    val downloadedBytes: Long,
    val totalBytes: Long,
    val reason: Int,
    val localUri: String?
) {
    val progress: Int
        get() = if (totalBytes > 0) {
            ((downloadedBytes * 100) / totalBytes).toInt().coerceIn(0, 100)
        } else 0

    val statusLabel: String
        get() = when (status) {
            DownloadManager.STATUS_PENDING -> "Waiting"
            DownloadManager.STATUS_RUNNING -> "Downloading"
            DownloadManager.STATUS_PAUSED -> "Paused by system"
            DownloadManager.STATUS_SUCCESSFUL -> "Completed"
            DownloadManager.STATUS_FAILED -> "Failed: ${failureLabel(reason)}"
            else -> "Unknown"
        }
}

object NexusDownloadTracker {
    private const val PREFS = "nexus_download_tracker"
    private const val IDS = "download_ids"

    fun enqueue(context: Context, request: DownloadManager.Request): Long {
        val manager = context.getSystemService(
            Context.DOWNLOAD_SERVICE
        ) as DownloadManager

        val id = manager.enqueue(request)
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val ids = prefs.getStringSet(IDS, emptySet())?.toMutableSet()
            ?: mutableSetOf()

        ids.add(id.toString())
        prefs.edit().putStringSet(IDS, ids).apply()
        return id
    }

    fun query(context: Context): List<NexusDownload> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val ids = prefs.getStringSet(IDS, emptySet())
            ?.mapNotNull { it.toLongOrNull() }
            ?: emptyList()

        if (ids.isEmpty()) return emptyList()

        val manager = context.getSystemService(
            Context.DOWNLOAD_SERVICE
        ) as DownloadManager

        val result = mutableListOf<NexusDownload>()

        ids.forEach { id ->
            var cursor: Cursor? = null
            try {
                cursor = manager.query(
                    DownloadManager.Query().setFilterById(id)
                ) ?: return@forEach

                if (!cursor.moveToFirst()) {
                    removeTrackedId(context, id)
                    return@forEach
                }

                if (cursor.moveToFirst()) {
                    fun long(column: String): Long {
                        val index = cursor.getColumnIndex(column)
                        return if (index >= 0 && !cursor.isNull(index)) {
                            cursor.getLong(index)
                        } else 0L
                    }

                    fun string(column: String): String? {
                        val index = cursor.getColumnIndex(column)
                        return if (index >= 0 && !cursor.isNull(index)) {
                            cursor.getString(index)
                        } else null
                    }

                    result.add(
                        NexusDownload(
                            id = id,
                            title = string(DownloadManager.COLUMN_TITLE)
                                ?: "Download",
                            status = long(DownloadManager.COLUMN_STATUS).toInt(),
                            downloadedBytes = long(
                                DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR
                            ),
                            totalBytes = long(
                                DownloadManager.COLUMN_TOTAL_SIZE_BYTES
                            ),
                            reason = long(DownloadManager.COLUMN_REASON).toInt(),
                            localUri = string(DownloadManager.COLUMN_LOCAL_URI)
                        )
                    )
                }
            } catch (_: Exception) {
                // A removed system download may no longer be queryable.
            } finally {
                cursor?.close()
            }
        }

        return result.sortedByDescending { it.id }
    }

    fun cancel(context: Context, id: Long) {
        val manager = context.getSystemService(
            Context.DOWNLOAD_SERVICE
        ) as DownloadManager
        manager.remove(id)
        removeTrackedId(context, id)
    }

    fun forget(context: Context, id: Long) {
        removeTrackedId(context, id)
    }

    private fun removeTrackedId(context: Context, id: Long) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val ids = prefs.getStringSet(IDS, emptySet())?.toMutableSet()
            ?: mutableSetOf()

        ids.remove(id.toString())
        prefs.edit().putStringSet(IDS, ids).apply()
    }

    fun open(context: Context, id: Long) {
        val manager = context.getSystemService(
            Context.DOWNLOAD_SERVICE
        ) as DownloadManager

        val uri: Uri = manager.getUriForDownloadedFile(id) ?: return
        val mime = manager.getMimeTypeForDownloadedFile(id) ?: "*/*"

        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, mime)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            // No compatible viewer installed.
        }
    }
}

@Composable
fun DownloadsDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val downloads = remember { mutableStateListOf<NexusDownload>() }

    LaunchedEffect(Unit) {
        while (true) {
            downloads.clear()
            downloads.addAll(NexusDownloadTracker.query(context))
            delay(1000)
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text("Downloads")
        },
        text = {
            if (downloads.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 100.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("No NEXUS downloads yet.")
                }
            } else {
                LazyColumn(
                    modifier = Modifier.heightIn(max = 430.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(downloads, key = { it.id }) { item ->
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                item.title,
                                style = MaterialTheme.typography.titleSmall,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )

                            Text(
                                item.statusLabel,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.secondary
                            )

                            if (
                                item.status == DownloadManager.STATUS_RUNNING ||
                                item.status == DownloadManager.STATUS_PENDING
                            ) {
                                LinearProgressIndicator(
                                    progress = { item.progress / 100f },
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }

                            if (item.totalBytes > 0) {
                                Text(
                                    "${formatBytes(item.downloadedBytes)} / ${formatBytes(item.totalBytes)}",
                                    style = MaterialTheme.typography.labelSmall
                                )
                            }

                            Row(
                                horizontalArrangement = Arrangement.End,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                when (item.status) {
                                    DownloadManager.STATUS_SUCCESSFUL -> {
                                        TextButton(
                                            onClick = {
                                                NexusDownloadTracker.open(context, item.id)
                                            }
                                        ) {
                                            Icon(Icons.Default.OpenInNew, null)
                                            Spacer(Modifier.width(4.dp))
                                            Text("Open")
                                        }
                                    }

                                    DownloadManager.STATUS_RUNNING,
                                    DownloadManager.STATUS_PENDING,
                                    DownloadManager.STATUS_PAUSED -> {
                                        TextButton(
                                            onClick = {
                                                NexusDownloadTracker.cancel(context, item.id)
                                            }
                                        ) {
                                            Icon(Icons.Default.Close, null)
                                            Spacer(Modifier.width(4.dp))
                                            Text("Cancel")
                                        }
                                    }

                                    else -> {
                                        TextButton(
                                            onClick = {
                                                NexusDownloadTracker.forget(context, item.id)
                                                downloads.removeAll { it.id == item.id }
                                            }
                                        ) {
                                            Icon(Icons.Default.DeleteOutline, null)
                                            Spacer(Modifier.width(4.dp))
                                            Text("Remove")
                                        }
                                    }
                                }
                            }

                            HorizontalDivider()
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Close")
            }
        }
    )
}

private fun formatBytes(bytes: Long): String {
    if (bytes < 1024) return "$bytes B"
    val kb = bytes / 1024.0
    if (kb < 1024) return String.format(Locale.US, "%.1f KB", kb)
    val mb = kb / 1024.0
    if (mb < 1024) return String.format(Locale.US, "%.1f MB", mb)
    val gb = mb / 1024.0
    return String.format(Locale.US, "%.2f GB", gb)
}

private fun failureLabel(reason: Int): String {
    return when (reason) {
        DownloadManager.ERROR_CANNOT_RESUME -> "Cannot resume"
        DownloadManager.ERROR_DEVICE_NOT_FOUND -> "Storage unavailable"
        DownloadManager.ERROR_FILE_ALREADY_EXISTS -> "File already exists"
        DownloadManager.ERROR_FILE_ERROR -> "File error"
        DownloadManager.ERROR_HTTP_DATA_ERROR -> "Network data error"
        DownloadManager.ERROR_INSUFFICIENT_SPACE -> "Insufficient storage"
        DownloadManager.ERROR_TOO_MANY_REDIRECTS -> "Too many redirects"
        DownloadManager.ERROR_UNHANDLED_HTTP_CODE -> "Unsupported HTTP response"
        DownloadManager.ERROR_UNKNOWN -> "Unknown download error"
        else -> "Download error ($reason)"
    }
}

