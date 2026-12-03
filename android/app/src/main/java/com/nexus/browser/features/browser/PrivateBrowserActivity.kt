package com.nexus.browser.features.browser

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.SafeBrowsingResponse
import android.webkit.SslErrorHandler
import android.net.http.SslError
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import android.graphics.Color
import android.view.inputmethod.EditorInfo
import android.text.InputType
import java.net.URLEncoder

class PrivateBrowserActivity : Activity() {

    private var privateWebView: WebView? = null
    private var addressField: EditText? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            super.onCreate(savedInstanceState)
            Toast.makeText(
                this,
                "Private browsing requires Android 9 or newer",
                Toast.LENGTH_LONG
            ).show()
            finish()
            return
        }

        // Must run before creating any WebView in this process.
        WebView.setDataDirectorySuffix("nexus_private")

        super.onCreate(savedInstanceState)

        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
        }

        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(8, 8, 8, 8)
        }

        addressField = EditText(this).apply {
            hint = "Search privately or enter address"
            setSingleLine(true)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            imeOptions = EditorInfo.IME_ACTION_GO
            setTextColor(Color.BLACK)
            setHintTextColor(Color.DKGRAY)
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_GO) {
                    loadAddress()
                    true
                } else {
                    false
                }
            }
        }

        val goButton = Button(this).apply {
            text = "Go"
            setOnClickListener { loadAddress() }
        }

        val exitButton = Button(this).apply {
            text = "Exit"
            setOnClickListener { finish() }
        }

        toolbar.addView(
            addressField,
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        )
        toolbar.addView(goButton)
        toolbar.addView(exitButton)

        val webView = WebView(this)
        privateWebView = webView

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                safeBrowsingEnabled = true
            }
        }

        CookieManager.getInstance().setAcceptCookie(true)

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val scheme = request.url.scheme?.lowercase()
                return scheme != "https" && scheme != "http"
            }

            override fun onPageStarted(
                view: WebView,
                url: String?,
                favicon: android.graphics.Bitmap?
            ) {
                super.onPageStarted(view, url, favicon)
                addressField?.setText(url.orEmpty())
            }

            override fun onReceivedSslError(
                view: WebView,
                handler: SslErrorHandler,
                error: SslError
            ) {
                handler.cancel()
            }
        }

        webView.webChromeClient = WebChromeClient()

        root.addView(toolbar)
        root.addView(
            webView,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        )

        setContentView(root)
        webView.loadUrl("https://www.google.com")
    }

    private fun loadAddress() {
        val raw = addressField?.text?.toString()?.trim().orEmpty()
        if (raw.isBlank()) return

        val target = when {
            raw.startsWith("https://", true) || raw.startsWith("http://", true) ->
                raw
            raw.contains(" ") || !raw.contains(".") ->
                "https://www.google.com/search?q=" +
                    URLEncoder.encode(raw, "UTF-8")
            else -> "https://$raw"
        }

        val scheme = android.net.Uri.parse(target).scheme?.lowercase()
        if (scheme != "https" && scheme != "http") {
            Toast.makeText(this, "Unsupported address", Toast.LENGTH_SHORT).show()
            return
        }

        privateWebView?.loadUrl(target)
    }

    override fun onBackPressed() {
        val webView = privateWebView
        if (webView?.canGoBack() == true) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        privateWebView?.let { webView ->
            webView.stopLoading()
            webView.loadUrl("about:blank")
            webView.clearHistory()
            webView.clearCache(true)
            webView.removeAllViews()
            webView.destroy()
        }
        privateWebView = null

        // Clear this private process's isolated browser data.
        CookieManager.getInstance().removeAllCookies(null)
        CookieManager.getInstance().flush()
        WebStorage.getInstance().deleteAllData()

        super.onDestroy()
    }
}

