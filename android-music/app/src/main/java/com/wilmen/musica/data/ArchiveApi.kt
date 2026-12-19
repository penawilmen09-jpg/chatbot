package com.wilmen.musica.data

import org.json.JSONObject
import java.net.URLEncoder

/**
 * Música gratuita y legal de Internet Archive (https://archive.org):
 * sellos netlabel, música con licencia libre y conciertos en vivo.
 */
object ArchiveApi {
    private const val COLLECTIONS = "collection:(netlabels OR opensource_audio OR audio_music OR etree)"

    suspend fun search(query: String): List<Album> {
        val q = if (query.isBlank()) "mediatype:audio AND collection:netlabels"
        else "(${query.trim()}) AND mediatype:audio AND $COLLECTIONS"
        val url = "https://archive.org/advancedsearch.php?q=${enc(q)}" +
            "&fl[]=identifier&fl[]=title&fl[]=creator&sort[]=downloads+desc&rows=40&output=json"
        val docs = JSONObject(httpGet(url)).getJSONObject("response").getJSONArray("docs")
        return (0 until docs.length()).map { i ->
            val d = docs.getJSONObject(i)
            val id = d.getString("identifier")
            Album(
                id = id,
                title = d.optString("title").ifBlank { id },
                artist = creator(d).ifBlank { "Internet Archive" },
                artworkUri = "https://archive.org/services/img/$id",
            )
        }
    }

    suspend fun tracks(album: Album): List<Track> {
        val meta = JSONObject(httpGet("https://archive.org/metadata/${album.id}"))
        val files = meta.optJSONArray("files") ?: return emptyList()
        val mp3s = (0 until files.length()).map { files.getJSONObject(it) }
            .filter { it.optString("name").endsWith(".mp3", ignoreCase = true) }
        // Si hay varias calidades, preferir la versión VBR para no repetir canciones.
        val preferred = mp3s.filter { it.optString("format") == "VBR MP3" }.ifEmpty { mp3s }
        return preferred
            .sortedWith(compareBy({ it.optString("track").substringBefore('/').toIntOrNull() ?: Int.MAX_VALUE }, { it.optString("name") }))
            .map { f ->
                val name = f.getString("name")
                val path = name.split('/').joinToString("/") { enc(it).replace("+", "%20") }
                Track(
                    id = "archive:${album.id}/$name",
                    title = f.optString("title").ifBlank { name.substringAfterLast('/').removeSuffix(".mp3") },
                    artist = f.optString("artist").ifBlank { f.optString("creator") }.ifBlank { album.artist },
                    uri = "https://archive.org/download/${album.id}/$path",
                    artworkUri = album.artworkUri,
                    durationMs = parseLength(f.optString("length")),
                )
            }
    }

    private fun creator(d: JSONObject): String {
        val arr = d.optJSONArray("creator")
        return if (arr != null) (0 until arr.length()).joinToString(", ") { arr.getString(it) }
        else d.optString("creator")
    }

    private fun parseLength(s: String): Long {
        if (s.isBlank()) return 0
        s.toDoubleOrNull()?.let { return (it * 1000).toLong() }
        val parts = s.split(':').mapNotNull { it.toIntOrNull() }
        return parts.fold(0L) { acc, p -> acc * 60 + p } * 1000
    }

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")
}
