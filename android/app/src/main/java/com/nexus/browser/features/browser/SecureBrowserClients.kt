package com.nexus.browser.features.browser

import android.content.Intent
import android.content.ActivityNotFoundException
import android.net.Uri
import android.net.http.SslError
import android.view.View
import android.webkit.SslErrorHandler
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import android.webkit.ValueCallback

class SecureBrowserClient(
    private val onPageStartedCallback: (String?) -> Unit,
    private val onPageFinishedCallback: (String?) -> Unit
) : WebViewClient() {

    override fun shouldOverrideUrlLoading(
        view: WebView?,
        request: WebResourceRequest?
    ): Boolean {
        val uri = request?.url ?: return true
        val scheme = uri.scheme?.lowercase() ?: return true

        if (scheme == "https" || scheme == "http") return false

        if (scheme == "mailto" || scheme == "tel") {
            try {
                view?.context?.startActivity(
                    Intent(Intent.ACTION_VIEW, uri)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            } catch (_: ActivityNotFoundException) {
                // No compatible external application.
            }
        }
        return true
    }

    override fun onPageStarted(
        view: WebView?,
        url: String?,
        favicon: android.graphics.Bitmap?
    ) {
        onPageStartedCallback(url)
    }

    override fun onPageFinished(view: WebView?, url: String?) {
        onPageFinishedCallback(url)
    }

    override fun onReceivedSslError(
        view: WebView?,
        handler: SslErrorHandler?,
        error: SslError?
    ) {
        handler?.cancel()
    }
}

class SecureBrowserChromeClient(
    private val onProgress: (Int) -> Unit,
    private val onTitle: (String?) -> Unit,
    private val onFileChooser: (
        ValueCallback<Array<Uri>>,
        FileChooserParams
    ) -> Boolean = { _, _ -> false },
    private val onShowFullscreen: (
        View,
        CustomViewCallback
    ) -> Unit = { _, _ -> },
    private val onHideFullscreen: () -> Unit = {}
) : WebChromeClient() {

    override fun onProgressChanged(view: WebView?, newProgress: Int) {
        onProgress(newProgress)
    }

    override fun onReceivedTitle(view: WebView?, title: String?) {
        onTitle(title)
    }

    override fun onShowFileChooser(
        webView: WebView?,
        filePathCallback: ValueCallback<Array<Uri>>?,
        fileChooserParams: FileChooserParams?
    ): Boolean {
        if (filePathCallback == null || fileChooserParams == null) return false
        return onFileChooser(filePathCallback, fileChooserParams)
    }

    override fun onShowCustomView(
        view: View?,
        callback: CustomViewCallback?
    ) {
        if (view == null || callback == null) return
        onShowFullscreen(view, callback)
    }

    override fun onHideCustomView() {
        onHideFullscreen()
    }
}
