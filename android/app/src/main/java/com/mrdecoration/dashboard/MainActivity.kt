package com.mrdecoration.dashboard

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.JavascriptInterface
import org.json.JSONObject
import org.json.JSONTokener

/** التطبيق: يعرض لوحة المتابعة كاملة، ويمرر إعداداتك للويدجيت */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var lastSync = ""

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val bg = Color.parseColor("#0f2027")
        window.statusBarColor = bg
        window.navigationBarColor = bg
        web = WebView(this)
        web.setBackgroundColor(bg)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            setGeolocationEnabled(true)
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == "mrdecoration.github.io") return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, r.url)) }
                return true
            }

            override fun onPageFinished(v: WebView, url: String) {
                sync()
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, cb: GeolocationPermissions.Callback) {
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION), 1)
                }
                cb.invoke(origin, true, false)
            }
        }
        // اللوحة تنادي LawhatiApp.sync() عند تغيير الإعدادات → الويدجيت يتحدّث فوراً
        web.addJavascriptInterface(object {
            @JavascriptInterface
            fun sync() { runOnUiThread { this@MainActivity.sync() } }
        }, "LawhatiApp")
        if (b != null) web.restoreState(b) else web.loadUrl(Data.DASH_URL)
    }

    /** ينسخ إعدادات اللوحة (العملة، المدينة، الألوان، مواد البناء) إلى الويدجيت */
    private fun sync() {
        val js = "(function(){return JSON.stringify({s:localStorage.getItem('dash_settings'),m:localStorage.getItem('dash_materials')})})()"
        web.evaluateJavascript(js) { r ->
            runCatching {
                val str = JSONTokener(r).nextValue() as String
                if (str == lastSync) return@runCatching
                val first = lastSync.isEmpty()
                lastSync = str
                val o = JSONObject(str)
                val e = Data.prefs(this).edit()
                if (!o.isNull("s")) e.putString("settings", o.getString("s"))
                if (!o.isNull("m")) e.putString("materials", o.getString("m"))
                e.apply()
                DashWidget.updateAll(this)
                if (!first || System.currentTimeMillis() - Data.cached(this).optLong("t", 0) > 5 * 60_000) UpdateWorker.now(this)
            }
        }
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        web.saveState(out)
    }

    override fun onPause() {
        super.onPause()
        sync()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
