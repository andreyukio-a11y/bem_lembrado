package com.bemlembrado.app

import android.Manifest
import android.annotation.SuppressLint
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private val baseUrl = "https://bem-lembrado.onrender.com"

    inner class AndroidBridge {
        @JavascriptInterface
        fun syncProfile(userId: String?, dependenteId: String?) {
            val cleanUser = userId?.takeIf { it.isNotBlank() && it != "null" } ?: ""
            val cleanDep = dependenteId?.takeIf { it.isNotBlank() && it != "null" } ?: ""
            getSharedPreferences("BemLembradoPrefs", Context.MODE_PRIVATE)
                .edit()
                .putString("usuario_id", cleanUser)
                .putString("dependente_id", cleanDep)
                .apply()
            runOnUiThread { triggerWidgetRefresh() }
        }

        @JavascriptInterface
        fun syncAlarms(itemsJson: String?) {
            AlarmScheduler.syncFromJson(this@MainActivity, itemsJson ?: "[]")
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        requestAppPermissions()

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = true
        settings.cacheMode = WebSettings.LOAD_NO_CACHE
        webView.clearCache(true)

        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    request.grant(request.resources)
                }
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val js = """
                    (function(){
                        try {
                            var uid = localStorage.getItem('bemlembrado_active_id_v3') || '';
                            var list = JSON.parse(localStorage.getItem('bemlembrado_profiles_list_v3') || '[]');
                            var p = list.find(function(x){ return x.id === uid; });
                            var dep = (p && p.role === 'cuidador') ? (p.dependenteId || '') : '';
                            if (window.AndroidBridge && uid) window.AndroidBridge.syncProfile(uid, dep);
                        } catch(e) {}
                    })()
                """.trimIndent()
                view?.evaluateJavascript(js, null)
            }
        }

        val targetUrl = intent?.getStringExtra("target_url") ?: baseUrl
        webView.loadUrl(targetUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val targetUrl = intent.getStringExtra("target_url")
        if (!targetUrl.isNullOrEmpty()) {
            webView.loadUrl(targetUrl)
        }
    }

    private fun triggerWidgetRefresh() {
        val manager = AppWidgetManager.getInstance(this)
        val ids = manager.getAppWidgetIds(ComponentName(this, BemLembradoWidgetProvider::class.java))
        if (ids.isNotEmpty()) {
            val updateIntent = Intent(this, BemLembradoWidgetProvider::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            }
            sendBroadcast(updateIntent)
        }
    }

    private fun requestAppPermissions() {
        val needed = mutableListOf<String>()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.RECORD_AUDIO)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
        if (needed.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, needed.toTypedArray(), 101)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (this::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
