package com.wilmen.musica.data

/** Una canción o emisora que se puede reproducir. */
data class Track(
    val id: String,
    val title: String,
    val artist: String,
    val uri: String,
    val artworkUri: String? = null,
    val durationMs: Long = 0L,
    val isLive: Boolean = false,
)

/** Un álbum o colección de Internet Archive. */
data class Album(
    val id: String,
    val title: String,
    val artist: String,
    val artworkUri: String,
)
