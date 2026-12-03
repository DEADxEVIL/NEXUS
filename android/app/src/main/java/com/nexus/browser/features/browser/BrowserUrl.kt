package com.nexus.browser.features.browser

import android.net.Uri

object BrowserUrl {
    fun resolve(input: String): String {
        val value = input.trim()
        if (value.isEmpty()) return "https://www.google.com"

        val uri = Uri.parse(value)
        val hasScheme = Regex("^[a-zA-Z][a-zA-Z0-9+.-]*:").containsMatchIn(value)

        if (hasScheme) {
            return if (uri.scheme.equals("http", true) ||
                uri.scheme.equals("https", true)) value
            else "https://www.google.com/search?q=${Uri.encode(value)}"
        }

        val looksLikeDomain = value.contains(".") &&
            !value.contains(" ") &&
            !value.startsWith(".")

        return if (looksLikeDomain) {
            "https://$value"
        } else {
            "https://www.google.com/search?q=${Uri.encode(value)}"
        }
    }
}
