package com.wilmen.musica.data

import org.json.JSONArray
import java.net.URLEncoder

/**
 * Emisoras de radio gratuitas de todo el mundo, desde el directorio
 * comunitario Radio Browser (https://www.radio-browser.info).
 */
object RadioApi {
    private val servers = listOf(
        "https://de1.api.radio-browser.info",
        "https://nl1.api.radio-browser.info",
        "https://at1.api.radio-browser.info",
    )

    suspend fun top(): List<Track> = query("/json/stations/topclick/60?hidebroken=true")

    suspend fun byCountry(countryCode: String): List<Track> =
        query("/json/stations/search?countrycode=${enc(countryCode)}&order=clickcount&reverse=true&hidebroken=true&limit=60")

    suspend fun byTag(tag: String): List<Track> =
        query("/json/stations/search?tag=${enc(tag)}&order=clickcount&reverse=true&hidebroken=true&limit=60")

    suspend fun search(name: String): List<Track> =
        query("/json/stations/search?name=${enc(name)}&order=clickcount&reverse=true&hidebroken=true&limit=60")

    private suspend fun query(path: String): List<Track> {
        var lastError: Exception? = null
        for (server in servers) {
            try {
                return parse(httpGet(server + path))
            } catch (e: Exception) {
                lastError = e
            }
        }
        throw lastError ?: IllegalStateException("Sin conexión")
    }

    private fun parse(json: String): List<Track> {
        val arr = JSONArray(json)
        return (0 until arr.length()).mapNotNull { i ->
            val o = arr.getJSONObject(i)
            val url = o.optString("url_resolved").ifBlank { o.optString("url") }
            if (url.isBlank()) return@mapNotNull null
            val country = o.optString("country")
            val tags = o.optString("tags").split(',').filter { it.isNotBlank() }.take(2).joinToString(", ")
            Track(
                id = "radio:" + o.optString("stationuuid"),
                title = o.optString("name").trim().ifBlank { "Emisora" },
                artist = listOf(country, tags).filter { it.isNotBlank() }.joinToString(" · ").ifBlank { "Radio en vivo" },
                uri = url,
                artworkUri = o.optString("favicon").takeIf { it.startsWith("http") },
                isLive = true,
            )
        }.distinctBy { it.title.lowercase() }
    }

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")
}
