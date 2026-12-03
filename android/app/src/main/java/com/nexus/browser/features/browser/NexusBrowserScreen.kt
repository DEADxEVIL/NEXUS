package com.nexus.browser.features.browser
import android.view.MotionEvent
import androidx.compose.foundation.background
import android.view.View
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.graphics.Color
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.rememberLauncherForActivityResult
import android.webkit.WebChromeClient
import android.webkit.ValueCallback
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.webkit.URLUtil


import android.app.DownloadManager
import com.nexus.browser.features.privacy.PrivacySettingsDialog
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.webkit.DownloadListener
import android.webkit.WebView
import android.view.ViewGroup
import android.widget.Toast
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.viewmodel.compose.viewModel
import java.net.URLDecoder

private enum class BrowserPanel {
    NONE, TABS, BOOKMARKS, HISTORY, DOWNLOADS
}

@Composable
fun NexusBrowserScreen(
    modifier: Modifier = Modifier,
    browserViewModel: BrowserViewModel = viewModel(),
    onLogout: () -> Unit = {}
) {
    val context = LocalContext.current
    val vm = browserViewModel

    var address by remember { mutableStateOf(vm.currentUrl.value) }
    var progress by remember { mutableIntStateOf(0) }
    var panel by remember { mutableStateOf(BrowserPanel.NONE) }
    var menuExpanded by remember { mutableStateOf(false) }
    var desktopMode by remember { mutableStateOf(false) }
    var showFind by remember { mutableStateOf(false) }
    var findText by remember { mutableStateOf("") }
    var findMatches by remember { mutableIntStateOf(0) }
    var activeMatch by remember { mutableIntStateOf(0) }
    var showPrivacySettings by remember { mutableStateOf(false) }

    val privacyPrefs = remember {
        context.getSharedPreferences("nexus_privacy", Context.MODE_PRIVATE)
    }

    var screenshotProtection by remember {
        mutableStateOf(privacyPrefs.getBoolean("screenshot_protection", false))
    }
    val activeTab = vm.tabs.firstOrNull { it.id == vm.currentTabId.value }
        ?: vm.tabs.firstOrNull()

    val webViews = remember { mutableStateMapOf<String, WebView>() }
    val webView = webViews[activeTab?.id]

    var pendingFileCallback by remember {
        mutableStateOf<ValueCallback<Array<Uri>>?>(null)
    }
    var fullscreenView by remember { mutableStateOf<View?>(null) }
    var fullscreenCallback by remember {
        mutableStateOf<WebChromeClient.CustomViewCallback?>(null)
    }

    val filePickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenMultipleDocuments()
    ) { selectedUris ->
        pendingFileCallback?.onReceiveValue(selectedUris.toTypedArray())
        pendingFileCallback = null
    }

    fun loadAddress() {
        val target = BrowserUrl.resolve(address)
        address = target
        vm.navigate(target)
        webView?.loadUrl(target)
    }

    fun downloadFile(
        url: String,
        userAgent: String?,
        contentDisposition: String?,
        mimeType: String?
    ) {
        try {
            val uri = Uri.parse(url)

            if (uri.scheme?.lowercase() != "https") {
                Toast.makeText(
                    context,
                    "For security, downloads require HTTPS",
                    Toast.LENGTH_LONG
                ).show()
                return
            }

            val guessedName = URLUtil.guessFileName(
                url,
                contentDisposition,
                mimeType
            )

            val safeName = guessedName
                .replace(Regex("[^A-Za-z0-9._-]"), "_")
                .take(120)
                .ifBlank { "nexus_download" }

            val downloadRequest = DownloadManager.Request(uri).apply {
                setTitle(safeName)
                setDescription("Downloading with NEXUS Browser")
                setNotificationVisibility(
                    DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                )
                setAllowedOverMetered(true)
                setAllowedOverRoaming(false)

                setDestinationInExternalPublicDir(
                    Environment.DIRECTORY_DOWNLOADS,
                    safeName
                )

                if (!mimeType.isNullOrBlank()) {
                    setMimeType(mimeType)
                }

                if (!userAgent.isNullOrBlank()) {
                    addRequestHeader("User-Agent", userAgent)
                }

                val cookies = CookieManager.getInstance().getCookie(url)
                if (!cookies.isNullOrBlank()) {
                    addRequestHeader("Cookie", cookies)
                }
            }

            NexusDownloadTracker.enqueue(context, downloadRequest)

            Toast.makeText(
                context,
                "Download started: $safeName",
                Toast.LENGTH_SHORT
            ).show()

        } catch (error: Exception) {
            Toast.makeText(
                context,
                "Unable to start download: ${error.localizedMessage ?: "Unknown error"}",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    LaunchedEffect(activeTab?.id, activeTab?.url, webView) {
        val view = webView ?: return@LaunchedEffect
        val target = activeTab?.url ?: return@LaunchedEffect

        if (view.url != target) {
            view.loadUrl(target)
        }
        address = target
    }

    DisposableEffect(Unit) {
        onDispose {
            webViews.values.toList().forEach { view ->
                view.stopLoading()
                view.removeAllViews()
                (view.parent as? ViewGroup)?.removeView(view)
                view.destroy()
            }
            webViews.clear()
        }
    }

    Column(modifier = modifier.fillMaxSize()) {

        // Address bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = address,
                onValueChange = { address = it },
                modifier = Modifier.weight(1f),
                singleLine = true,
                placeholder = { Text("Search or enter address") },
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Uri,
                    imeAction = ImeAction.Go
                ),
                keyboardActions = KeyboardActions(
                    onGo = { loadAddress() }
                )
            )

            IconButton(onClick = { loadAddress() }) {
                Icon(Icons.Default.Search, contentDescription = "Go")
            }
        }

        if (progress in 1..99) {
            LinearProgressIndicator(
                progress = { progress / 100f },
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Tab strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            vm.tabs.forEach { tab ->
                val selected = tab.id == vm.currentTabId.value

                Surface(
                    color = if (selected) {
                        MaterialTheme.colorScheme.secondaryContainer
                    } else {
                        MaterialTheme.colorScheme.surfaceVariant
                    },
                    shape = MaterialTheme.shapes.medium,
                    modifier = Modifier.padding(end = 5.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .clickable { vm.switchTab(tab.id) }
                            .padding(start = 10.dp, top = 5.dp, bottom = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = tab.title.take(16),
                            style = MaterialTheme.typography.labelMedium
                        )
                        IconButton(
                            onClick = { vm.closeTab(tab.id) },
                            modifier = Modifier.size(30.dp)
                        ) {
                            Icon(
                                Icons.Default.Close,
                                contentDescription = "Close tab",
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }
                }
            }

            IconButton(onClick = { vm.addTab() }) {
                Icon(Icons.Default.Add, contentDescription = "New tab")
            }
        }

        // Find in page
        if (showFind) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = findText,
                    onValueChange = { value ->
                        findText = value
                        activeMatch = 0
                        findMatches = 0

                        if (value.isBlank()) {
                            webView?.clearMatches()
                        } else {
                            webView?.findAllAsync(value)
                        }
                    },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    placeholder = { Text("Find in page") },
                    keyboardOptions = KeyboardOptions(
                        imeAction = ImeAction.Search
                    ),
                    keyboardActions = KeyboardActions(
                        onSearch = {
                            webView?.findAllAsync(findText)
                            webView?.findNext(true)
                        }
                    )
                )

                Text(
                    text = "$activeMatch/$findMatches",
                    style = MaterialTheme.typography.labelSmall,
                    modifier = Modifier.padding(horizontal = 4.dp)
                )

                IconButton(
                    enabled = findMatches > 0,
                    onClick = { webView?.findNext(false) }
                ) {
                    Icon(
                        Icons.Default.KeyboardArrowUp,
                        contentDescription = "Previous match"
                    )
                }

                IconButton(
                    enabled = findMatches > 0,
                    onClick = { webView?.findNext(true) }
                ) {
                    Icon(
                        Icons.Default.KeyboardArrowDown,
                        contentDescription = "Next match"
                    )
                }

                IconButton(onClick = {
                    webView?.clearMatches()
                    findText = ""
                    findMatches = 0
                    activeMatch = 0
                    showFind = false
                }) {
                    Icon(Icons.Default.Close, contentDescription = "Close find")
                }
            }
        }

        // Independent WebView instance for every open tab.
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
        ) {
            vm.tabs.forEach { tab ->
                key(tab.id) {
                    DisposableEffect(tab.id) {
                        onDispose {
                            webViews.remove(tab.id)?.let { oldView ->
                                try {
                                    oldView.stopLoading()
                                    (oldView.parent as? ViewGroup)?.removeView(oldView)
                                    oldView.webChromeClient = null
                                    // Keep the WebViewClient reference until destroy().
                                    oldView.removeAllViews()
                                    oldView.destroy()
                                } catch (_: Exception) {
                                    // Ignore cleanup errors during tab disposal.
                                }
                            }
                        }
                    }

                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            WebView(ctx).apply {
                                BrowserEngine.configure(ctx, this)

                                setFindListener(
                                    WebView.FindListener { activeOrdinal, numberOfMatches, _ ->
                                        if (vm.currentTabId.value == tab.id) {
                                            findMatches = numberOfMatches
                                            activeMatch = if (numberOfMatches > 0) {
                                                activeOrdinal + 1
                                            } else {
                                                0
                                            }
                                        }
                                    }
                                )

                                var pullStartY = 0f
                                var pullStartX = 0f
                                var startedAtTop = false

                                setOnTouchListener { view, event ->
                                    when (event.actionMasked) {
                                        MotionEvent.ACTION_DOWN -> {
                                            pullStartY = event.y
                                            pullStartX = event.x
                                            startedAtTop = scrollY <= 0
                                        }

                                        MotionEvent.ACTION_UP -> {
                                            val deltaY = event.y - pullStartY
                                            val deltaX = kotlin.math.abs(event.x - pullStartX)
                                            val threshold = ctx.resources.displayMetrics.density * 110f

                                            if (
                                                startedAtTop &&
                                                scrollY <= 0 &&
                                                deltaY > threshold &&
                                                deltaY > deltaX * 1.5f &&
                                                true
                                            ) {
                                                reload()
                                            }

                                            startedAtTop = false
                                        }

                                        MotionEvent.ACTION_CANCEL -> {
                                            startedAtTop = false
                                        }
                                    }

                                    false
                                }

                                webViewClient = SecureBrowserClient(
                                    onPageStartedCallback = { url ->
                                        if (
                                            vm.currentTabId.value == tab.id &&
                                            !url.isNullOrBlank()
                                        ) {
                                            address = url
                                        }
                                    },
                                    onPageFinishedCallback = { url ->
                                        if (!url.isNullOrBlank()) {
                                            vm.updatePage(tab.id, url, title)
                                            vm.recordHistory(title ?: url, url)

                                            if (vm.currentTabId.value == tab.id) {
                                                address = url
                                            }
                                        }
                                    }
                                )

                                webChromeClient = SecureBrowserChromeClient(
                                    onProgress = { value ->
                                        if (vm.currentTabId.value == tab.id) {
                                            progress = value
                                        }
                                    },
                                    onTitle = { pageTitle ->
                                        if (!pageTitle.isNullOrBlank()) {
                                            vm.updatePage(tab.id, url, pageTitle)
                                        }
                                    },
                                    onFileChooser = { callback, params ->
                                        pendingFileCallback?.onReceiveValue(null)
                                        pendingFileCallback = callback

                                        val types = params.acceptTypes
                                            .filter { it.isNotBlank() }
                                            .toTypedArray()
                                            .ifEmpty { arrayOf("*/*") }

                                        try {
                                            filePickerLauncher.launch(types)
                                            true
                                        } catch (_: Exception) {
                                            pendingFileCallback?.onReceiveValue(null)
                                            pendingFileCallback = null
                                            false
                                        }
                                    },
                                    onShowFullscreen = { view, callback ->
                                        (view.parent as? ViewGroup)?.removeView(view)
                                        fullscreenView = view
                                        fullscreenCallback = callback
                                    },
                                    onHideFullscreen = {
                                        fullscreenView = null
                                        fullscreenCallback?.onCustomViewHidden()
                                        fullscreenCallback = null
                                    }
                                )
                                setDownloadListener(
                                    DownloadListener {
                                            url,
                                            userAgent,
                                            disposition,
                                            mimeType,
                                            _ ->
                                        downloadFile(
                                            url,
                                            userAgent,
                                            disposition,
                                            mimeType
                                        )
                                    }
                                )

                                webViews[tab.id] = this
                                loadUrl(tab.url)
                            }
                        },
                        update = { view ->
                            view.visibility =
                                if (vm.currentTabId.value == tab.id) {
                                    android.view.View.VISIBLE
                                } else {
                                    android.view.View.INVISIBLE
                                }

                            if (
                                tab.id == vm.currentTabId.value &&
                                view.url != tab.url &&
                                view.url.isNullOrBlank()
                            ) {
                                view.loadUrl(tab.url)
                            }
                        }
                    )
                }
            }
        }

        // Navigation toolbar
        Surface(
            tonalElevation = 3.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(vertical = 3.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = {
                    webView?.let { if (it.canGoBack()) it.goBack() }
                }) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back")
                }

                IconButton(onClick = {
                    webView?.let { if (it.canGoForward()) it.goForward() }
                }) {
                    Icon(Icons.Default.ArrowForward, contentDescription = "Forward")
                }

                IconButton(onClick = { webView?.reload() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Reload")
                }

                IconButton(onClick = {
                    address = "https://www.google.com"
                    vm.navigate(address)
                    webView?.loadUrl(address)
                }) {
                    Icon(Icons.Default.Home, contentDescription = "Home")
                }

                IconButton(onClick = {
                    val url = webView?.url ?: return@IconButton
                    val title = webView?.title ?: url
                    val added = vm.addBookmark(title, url)
                    Toast.makeText(
                        context,
                        if (added) "Bookmark saved" else "Already bookmarked",
                        Toast.LENGTH_SHORT
                    ).show()
                }) {
                    Icon(Icons.Default.BookmarkAdd, contentDescription = "Bookmark")
                }

                IconButton(onClick = { menuExpanded = true }) {
                    Icon(Icons.Default.MoreVert, contentDescription = "More")
                }

                DropdownMenu(
                    expanded = menuExpanded,
                    onDismissRequest = { menuExpanded = false }
                ) {
                    DropdownMenuItem(
                        text = { Text("Tabs (${vm.tabs.size})") },
                        leadingIcon = { Icon(Icons.Default.Tab, null) },
                        onClick = {
                            menuExpanded = false
                            panel = BrowserPanel.TABS
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Bookmarks") },
                        leadingIcon = { Icon(Icons.Default.Bookmarks, null) },
                        onClick = {
                            menuExpanded = false
                            panel = BrowserPanel.BOOKMARKS
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("History") },
                        leadingIcon = { Icon(Icons.Default.History, null) },
                        onClick = {
                            menuExpanded = false
                            panel = BrowserPanel.HISTORY
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Find in page") },
                        leadingIcon = { Icon(Icons.Default.FindInPage, null) },
                        onClick = {
                            menuExpanded = false
                            showFind = true
                        }
                    )
                    DropdownMenuItem(
                        text = { Text(if (desktopMode) "Mobile site" else "Desktop site") },
                        leadingIcon = { Icon(Icons.Default.DesktopWindows, null) },
                        onClick = {
                            menuExpanded = false
                            desktopMode = !desktopMode
                            webView?.let {
                                BrowserEngine.setDesktopMode(context, it, desktopMode)
                            }
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Private browsing") },
                        leadingIcon = { Icon(Icons.Default.VisibilityOff, null) },
                        onClick = {
                            menuExpanded = false
                            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                                context.startActivity(
                                    Intent(context, PrivateBrowserActivity::class.java)
                                )
                            } else {
                                Toast.makeText(
                                    context,
                                    "Private browsing requires Android 9 or newer",
                                    Toast.LENGTH_LONG
                                ).show()
                            }
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Privacy & Security") },
                        leadingIcon = { Icon(Icons.Default.Security, null) },
                        onClick = {
                            menuExpanded = false
                            showPrivacySettings = true
                        }
                    )
                    DropdownMenuItem(
    text = { Text("Downloads") },
    leadingIcon = { Icon(Icons.Default.Download, null) },
    onClick = {
        menuExpanded = false
        panel = BrowserPanel.DOWNLOADS
    }
)
                    DropdownMenuItem(
                        text = { Text("Sign out") },
                        leadingIcon = { Icon(Icons.Default.Logout, null) },
                        onClick = {
                            menuExpanded = false
                            onLogout()
                        }
                    )
                }
            }
        }
    }

    // Apply screenshot protection to the hosting activity.
    DisposableEffect(screenshotProtection) {
        val activity = context.findNexusActivity()
        if (screenshotProtection) {
            activity?.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            activity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
        onDispose { }
    }

    if (showPrivacySettings) {
        PrivacySettingsDialog(
            screenshotProtectionEnabled = screenshotProtection,
            onScreenshotProtectionChange = { enabled ->
                screenshotProtection = enabled
                privacyPrefs.edit()
                    .putBoolean("screenshot_protection", enabled)
                    .apply()
            },
            onClearBrowsingData = {
                vm.clearHistory()

                webViews.values.toList().forEach { view ->
                    view.clearHistory()
                    view.clearCache(true)
                    view.clearFormData()
                    view.clearSslPreferences()
                }

                CookieManager.getInstance().removeAllCookies {
                    CookieManager.getInstance().flush()
                }
                CookieManager.getInstance().flush()
                WebStorage.getInstance().deleteAllData()

                Toast.makeText(
                    context,
                    "Browsing data cleared",
                    Toast.LENGTH_SHORT
                ).show()
            },
            onDismiss = { showPrivacySettings = false }
        )
    }
    val activeFullscreenView = fullscreenView
    if (activeFullscreenView != null) {
        Dialog(
            onDismissRequest = {
                fullscreenCallback?.onCustomViewHidden()
                fullscreenCallback = null
                fullscreenView = null
            },
            properties = DialogProperties(
                usePlatformDefaultWidth = false,
                decorFitsSystemWindows = false
            )
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black)
            ) {
                AndroidView(
                    factory = { activeFullscreenView },
                    modifier = Modifier.fillMaxSize()
                )
            }
        }
    }
    // Browser management panels
    when (panel) {
        BrowserPanel.TABS -> AlertDialog(
            onDismissRequest = { panel = BrowserPanel.NONE },
            title = { Text("Open tabs (${vm.tabs.size})") },
            text = {
                LazyColumn {
                    items(vm.tabs, key = { it.id }) { tab ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    vm.switchTab(tab.id)
                                    panel = BrowserPanel.NONE
                                }
                                .padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(tab.title, style = MaterialTheme.typography.bodyMedium)
                                Text(
                                    tab.url,
                                    style = MaterialTheme.typography.bodySmall,
                                    maxLines = 1
                                )
                            }
                            TextButton(
                                onClick = {
                                    vm.duplicateTab(tab.id)
                                    panel = BrowserPanel.NONE
                                }
                            ) {
                                Text("Copy")
                            }

                            TextButton(
                                onClick = {
                                    vm.closeOtherTabs(tab.id)
                                    panel = BrowserPanel.NONE
                                }
                            ) {
                                Text("Keep")
                            }

                            IconButton(onClick = { vm.closeTab(tab.id) }) {
                                Icon(Icons.Default.Close, contentDescription = "Close tab")
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { panel = BrowserPanel.NONE }) {
                    Text("Done")
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    vm.addTab()
                    panel = BrowserPanel.NONE
                }) {
                    Text("New tab")
                }
            }
        )

        BrowserPanel.BOOKMARKS -> AlertDialog(
            onDismissRequest = { panel = BrowserPanel.NONE },
            title = { Text("Bookmarks") },
            text = {
                if (vm.bookmarks.isEmpty()) {
                    Text("No bookmarks saved.")
                } else {
                    LazyColumn {
                        items(vm.bookmarks, key = { it.id }) { item ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        vm.navigate(item.url)
                                        address = item.url
                                        webView?.loadUrl(item.url)
                                        panel = BrowserPanel.NONE
                                    }
                                    .padding(vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(item.title, style = MaterialTheme.typography.bodyMedium)
                                    Text(
                                        item.url,
                                        style = MaterialTheme.typography.bodySmall,
                                        maxLines = 1
                                    )
                                }
                                IconButton(onClick = { vm.removeBookmark(item.id) }) {
                                    Icon(Icons.Default.Delete, contentDescription = "Remove bookmark")
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { panel = BrowserPanel.NONE }) {
                    Text("Close")
                }
            }
        )

        BrowserPanel.HISTORY -> AlertDialog(
            onDismissRequest = { panel = BrowserPanel.NONE },
            title = { Text("Browsing history") },
            text = {
                Column {
                    if (vm.history.isEmpty()) {
                        Text("No browsing history.")
                    } else {
                        LazyColumn {
                            items(vm.history, key = { it.id }) { item ->
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable {
                                            vm.navigate(item.url)
                                            address = item.url
                                            webView?.loadUrl(item.url)
                                            panel = BrowserPanel.NONE
                                        }
                                        .padding(vertical = 8.dp)
                                ) {
                                    Text(item.title, style = MaterialTheme.typography.bodyMedium)
                                    Text(
                                        item.url,
                                        style = MaterialTheme.typography.bodySmall,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { panel = BrowserPanel.NONE }) {
                    Text("Close")
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    vm.clearHistory()
                }) {
                    Text("Clear history")
                }
            }
        )

        BrowserPanel.DOWNLOADS -> DownloadsDialog(onDismiss = { panel = BrowserPanel.NONE })

        BrowserPanel.NONE -> Unit
    }
}

@Composable
fun BrowserScreen(
    modifier: Modifier = Modifier
) {
    NexusBrowserScreen(modifier = modifier)
}






private fun Context.findNexusActivity(): Activity? {
    var current: Context = this

    while (current is ContextWrapper) {
        if (current is Activity) return current
        current = current.baseContext
    }

    return current as? Activity
}








