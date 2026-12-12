package com.mrdecoration.dashboard

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import java.util.Locale

/** جلب البيانات وحفظها — نفس مصادر لوحة المتابعة على الويب */
object Data {
    const val DASH_URL = "https://mrdecoration.github.io/dashboard/"
    const val OZ = 31.1034768

    fun prefs(c: Context): SharedPreferences = c.getSharedPreferences("dash", Context.MODE_PRIVATE)

    fun http(url: String): String {
        val con = URL(url).openConnection() as HttpURLConnection
        con.connectTimeout = 15000
        con.readTimeout = 20000
        con.instanceFollowRedirects = true
        con.setRequestProperty("User-Agent", "Lawhati-Android")
        try {
            if (con.responseCode !in 200..299) throw IllegalStateException("HTTP ${con.responseCode}")
            return con.inputStream.bufferedReader().use { it.readText() }
        } finally {
            con.disconnect()
        }
    }

    class Settings(o: JSONObject) {
        val currency: String = o.optString("currency", "EGP").ifBlank { "EGP" }
        val watch: List<String> = run {
            val a = o.optJSONArray("watch")
            val l = if (a == null) emptyList() else (0 until a.length()).map { a.optString(it) }
            l.filter { it.isNotBlank() && it != currency }.ifEmpty { listOf(if (currency == "USD") "EUR" else "USD") }
        }
        private val city: JSONObject = o.optJSONObject("city") ?: JSONObject()
        val cityName: String = city.optString("name", "القاهرة")
        val lat: Double = city.optDouble("lat", 30.0444).let { if (it.isNaN()) 30.0444 else it }
        val lon: Double = city.optDouble("lon", 31.2357).let { if (it.isNaN()) 31.2357 else it }
        val method: Int = o.optInt("method", 5)
        val premium: Double = o.optDouble("goldPremium", 0.0).let { if (it.isNaN()) 0.0 else it }
        val materialsUrl: String = o.optString("materialsUrl", "")
        val light: Boolean = o.optString("theme", "dark") == "light"
        val bg: List<String> = run {
            val a = o.optJSONArray("bg")
            if (a != null && a.length() >= 3) (0 until 3).map { a.optString(it) } else listOf("#0f2027", "#203a43", "#2c5364")
        }
        val accent: String = o.optString("accent", "#38bdf8")
        val radius: Double = o.optDouble("radius", 22.0).let { if (it.isNaN()) 22.0 else it }
    }

    fun settings(c: Context): Settings = Settings(
        try { JSONObject(prefs(c).getString("settings", null) ?: "{}") } catch (e: Exception) { JSONObject() }
    )

    fun cached(c: Context): JSONObject =
        try { JSONObject(prefs(c).getString("data", null) ?: "{}") } catch (e: Exception) { JSONObject() }

    private fun today(): String {
        val cal = Calendar.getInstance()
        return String.format(Locale.US, "%02d-%02d-%d", cal.get(Calendar.DAY_OF_MONTH), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.YEAR))
    }

    fun refresh(c: Context) {
        val s = settings(c)
        val d = cached(c)
        val ds = today()
        var ok = 0
        runCatching {
            d.put("rates", JSONObject(http("https://open.er-api.com/v6/latest/USD")).getJSONObject("rates")); ok++
        }
        runCatching {
            val x = JSONObject(http("https://api.gold-api.com/price/XAU")).getDouble("price")
            if (d.has("xau") && d.optString("xauDay") != ds) d.put("xauPrev", d.getDouble("xau"))
            d.put("xau", x); d.put("xauDay", ds); ok++
        }
        runCatching {
            d.put("wx", JSONObject(http("https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1"))); ok++
        }
        runCatching {
            val j = JSONObject(http("https://api.aladhan.com/v1/timings/$ds?latitude=${s.lat}&longitude=${s.lon}&method=${s.method}"))
            d.put("pr", j.getJSONObject("data").getJSONObject("timings")); d.put("prDay", ds); ok++
        }
        if (s.materialsUrl.isNotBlank()) runCatching {
            val u = if (s.materialsUrl.startsWith("http")) s.materialsUrl else DASH_URL + s.materialsUrl.removePrefix("./").removePrefix("/")
            val m = parseMaterials(http(u))
            if (m.length() > 0) d.put("mats", m)
        } else d.remove("mats")
        if (ok == 0) throw IllegalStateException("offline")
        d.put("t", System.currentTimeMillis())
        prefs(c).edit().putString("data", d.toString()).apply()
    }

    private fun num(s: String?): Double? {
        if (s == null) return null
        val t = s.map { ch -> if (ch in '٠'..'٩') ('0' + (ch - '٠')) else ch }.joinToString("")
            .replace("٫", ".").replace(Regex("[٬,\\s]"), "").replace(Regex("[^0-9.\\-]"), "")
        return t.toDoubleOrNull()
    }

    private fun parseCsv(t: String): List<List<String>> {
        val rows = mutableListOf<List<String>>()
        var row = mutableListOf<String>()
        val f = StringBuilder()
        var q = false
        var i = 0
        while (i < t.length) {
            val ch = t[i]
            if (q) {
                if (ch == '"') { if (i + 1 < t.length && t[i + 1] == '"') { f.append('"'); i++ } else q = false } else f.append(ch)
            } else when (ch) {
                '"' -> q = true
                ',', '\t' -> { row.add(f.toString()); f.setLength(0) }
                '\n' -> { row.add(f.toString()); f.setLength(0); rows.add(row); row = mutableListOf() }
                '\r' -> {}
                else -> f.append(ch)
            }
            i++
        }
        if (f.isNotEmpty() || row.isNotEmpty()) { row.add(f.toString()); rows.add(row) }
        return rows.filter { r -> r.any { it.isNotBlank() } }
    }

    fun parseMaterials(txt: String): JSONArray {
        val out = JSONArray()
        val trimmed = txt.trim()
        if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
            runCatching {
                val arr = if (trimmed.startsWith("[")) JSONArray(trimmed) else JSONObject(trimmed).let { it.optJSONArray("items") ?: it.optJSONArray("materials") ?: JSONArray() }
                for (k in 0 until arr.length()) {
                    val o = arr.getJSONObject(k)
                    val p = num(o.opt("price")?.toString() ?: o.opt("السعر")?.toString()) ?: continue
                    out.put(JSONObject().put("name", o.optString("name", o.optString("الاسم"))).put("unit", o.optString("unit", o.optString("الوحدة"))).put("price", p))
                }
            }
            return out
        }
        for (r in parseCsv(txt)) {
            val name = r.getOrNull(0)?.trim().orEmpty()
            val unit = if (r.size >= 3) r[1].trim() else ""
            val price = num(if (r.size >= 3) r[2] else r.getOrNull(1)) ?: continue
            if (name.isEmpty()) continue
            out.put(JSONObject().put("name", name).put("unit", unit).put("price", price))
        }
        return out
    }
}
