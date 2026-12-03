package com.nexus.browser.features.browser

import android.content.Context
import android.webkit.WebSettings
import android.webkit.WebView

object BrowserEngine {

    fun configure(context: Context, webView: WebView) {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = false

            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false

            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mediaPlaybackRequiresUserGesture = true

            builtInZoomControls = true
            displayZoomControls = false

            safeBrowsingEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        webView.isVerticalScrollBarEnabled = true
        webView.isHorizontalScrollBarEnabled = false
    }

    fun setDesktopMode(context: Context, webView: WebView, enabled: Boolean) {
        val defaultAgent = WebSettings.getDefaultUserAgent(context)

        webView.settings.userAgentString = if (enabled) {
            defaultAgent
                .replace("; wv", "")
                .replace(" Mobile", "")
                .replace(" Android", "")
        } else {
            defaultAgent
        }

        webView.settings.useWideViewPort = enabled
        webView.settings.loadWithOverviewMode = enabled
        webView.reload()
    }
}
