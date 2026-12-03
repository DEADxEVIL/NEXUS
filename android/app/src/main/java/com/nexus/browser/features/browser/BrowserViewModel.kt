package com.nexus.browser.features.browser

import android.app.Application
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.lifecycle.AndroidViewModel
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import java.util.UUID

data class BrowserTab(
    val id: String = UUID.randomUUID().toString(),
    val url: String = "https://www.google.com",
    val title: String = "New tab"
)

data class BrowserBookmark(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val url: String,
    val createdAt: Long = System.currentTimeMillis()
)

data class BrowserHistoryEntry(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val url: String,
    val visitedAt: Long = System.currentTimeMillis()
)

class BrowserViewModel(application: Application) : AndroidViewModel(application) {

    private val prefs = application.getSharedPreferences(
        "nexus_browser_data",
        Application.MODE_PRIVATE
    )
    private val gson = Gson()

    val tabs = mutableStateListOf<BrowserTab>()
    val bookmarks = mutableStateListOf<BrowserBookmark>()
    val history = mutableStateListOf<BrowserHistoryEntry>()

    val currentTabId = mutableStateOf("")
    val currentUrl = mutableStateOf("https://www.google.com")
    val currentTitle = mutableStateOf("NEXUS Browser")

    init {
        restoreData()
    }

    val currentTab: BrowserTab
        get() = tabs.firstOrNull { it.id == currentTabId.value }
            ?: tabs.firstOrNull()
            ?: BrowserTab()

    private inline fun <reified T> readList(key: String): List<T> {
        return try {
            val json = prefs.getString(key, null) ?: return emptyList()
            val type = object : TypeToken<List<T>>() {}.type
            gson.fromJson<List<T>>(json, type) ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun restoreData() {
        bookmarks.addAll(readList<BrowserBookmark>("bookmarks"))
        history.addAll(readList<BrowserHistoryEntry>("history"))

        val savedTabs = readList<BrowserTab>("tabs")
        tabs.addAll(savedTabs.ifEmpty { listOf(BrowserTab()) })

        val savedId = prefs.getString("current_tab_id", null)
        currentTabId.value = tabs.firstOrNull { it.id == savedId }?.id
            ?: tabs.first().id

        syncCurrentTab()
    }

    private fun saveData() {
        prefs.edit()
            .putString("tabs", gson.toJson(tabs.toList()))
            .putString("bookmarks", gson.toJson(bookmarks.toList()))
            .putString("history", gson.toJson(history.toList()))
            .putString("current_tab_id", currentTabId.value)
            .apply()
    }

    private fun syncCurrentTab() {
        val tab = tabs.firstOrNull { it.id == currentTabId.value }
            ?: tabs.firstOrNull()
            ?: return

        currentTabId.value = tab.id
        currentUrl.value = tab.url
        currentTitle.value = tab.title
    }

    fun updatePage(url: String?, title: String?) {
        updatePage(currentTabId.value, url, title)
    }

    fun updatePage(tabId: String, url: String?, title: String?) {
        val safeUrl = url?.takeIf {
            it.startsWith("https://") || it.startsWith("http://")
        } ?: return

        val index = tabs.indexOfFirst { it.id == tabId }
        if (index < 0) return

        val old = tabs[index]
        val updated = old.copy(
            url = safeUrl,
            title = title?.takeIf { it.isNotBlank() } ?: old.title
        )

        tabs[index] = updated

        if (tabId == currentTabId.value) {
            currentUrl.value = updated.url
            currentTitle.value = updated.title
        }

        saveData()
    }

    fun navigate(url: String) {
        val resolved = BrowserUrl.resolve(url)
        currentUrl.value = resolved

        val index = tabs.indexOfFirst { it.id == currentTabId.value }
        if (index >= 0) {
            tabs[index] = tabs[index].copy(url = resolved)
        }
        saveData()
    }

    fun addTab() {
        val tab = BrowserTab()
        tabs.add(tab)
        currentTabId.value = tab.id
        syncCurrentTab()
        saveData()
    }

    fun switchTab(id: String) {
        if (tabs.none { it.id == id }) return
        currentTabId.value = id
        syncCurrentTab()
        saveData()
    }

    fun duplicateTab(id: String) {
        val source = tabs.firstOrNull { it.id == id } ?: return
        val sourceIndex = tabs.indexOfFirst { it.id == id }

        val duplicate = BrowserTab(
            url = source.url,
            title = source.title
        )

        tabs.add((sourceIndex + 1).coerceAtMost(tabs.size), duplicate)
        currentTabId.value = duplicate.id
        syncCurrentTab()
        saveData()
    }

    fun closeOtherTabs(keepId: String) {
        if (tabs.none { it.id == keepId }) return

        tabs.removeAll { it.id != keepId }
        currentTabId.value = keepId
        syncCurrentTab()
        saveData()
    }

    fun closeTab(id: String) {
        val index = tabs.indexOfFirst { it.id == id }
        if (index < 0) return

        tabs.removeAt(index)

        if (tabs.isEmpty()) {
            tabs.add(BrowserTab())
        }

        if (currentTabId.value == id) {
            val nextIndex = (index - 1).coerceAtLeast(0)
                .coerceAtMost(tabs.lastIndex)
            currentTabId.value = tabs[nextIndex].id
        }

        syncCurrentTab()
        saveData()
    }

    fun addBookmark(title: String, url: String): Boolean {
        if (bookmarks.any { it.url == url }) return false

        bookmarks.add(
            0,
            BrowserBookmark(
                title = title.ifBlank { url },
                url = url
            )
        )
        saveData()
        return true
    }

    fun removeBookmark(id: String) {
        bookmarks.removeAll { it.id == id }
        saveData()
    }

    fun isBookmarked(url: String): Boolean =
        bookmarks.any { it.url == url }

    fun recordHistory(title: String, url: String) {
        if (!url.startsWith("http://") && !url.startsWith("https://")) return

        if (history.firstOrNull()?.url == url) return

        history.add(
            0,
            BrowserHistoryEntry(
                title = title.ifBlank { url },
                url = url
            )
        )

        while (history.size > 500) {
            history.removeAt(history.lastIndex)
        }

        saveData()
    }

    fun clearHistory() {
        history.clear()
        saveData()
    }
}

