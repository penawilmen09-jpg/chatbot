package com.wilmen.musica.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.wilmen.musica.data.Album
import com.wilmen.musica.data.ArchiveApi
import com.wilmen.musica.data.LocalMusic
import com.wilmen.musica.data.RadioApi
import com.wilmen.musica.data.Track
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import java.util.Locale

sealed interface Load<out T> {
    data object Idle : Load<Nothing>
    data object Loading : Load<Nothing>
    data class Ok<T>(val data: T) : Load<T>
    data class Fail(val message: String) : Load<Nothing>
}

private const val NET_ERROR = "No hay conexión o el servicio no responde. Revisa tu internet e inténtalo de nuevo."

class LocalViewModel(app: Application) : AndroidViewModel(app) {
    val tracks = MutableStateFlow<Load<List<Track>>>(Load.Idle)
    fun load() {
        tracks.value = Load.Loading
        viewModelScope.launch {
            tracks.value = try { Load.Ok(LocalMusic.load(getApplication())) }
            catch (e: Exception) { Load.Fail("No se pudo leer tu música.") }
        }
    }
}

class RadioViewModel : ViewModel() {
    val stations = MutableStateFlow<Load<List<Track>>>(Load.Idle)
    val selected = MutableStateFlow("Populares")
    private var job: Job? = null

    val countryCode: String = Locale.getDefault().country.ifBlank { "US" }

    init { select("Populares") }

    fun select(chip: String) {
        selected.value = chip
        run {
            when (chip) {
                "Populares" -> RadioApi.top()
                "Mi país" -> RadioApi.byCountry(countryCode)
                else -> RadioApi.byTag(RADIO_TAGS[chip] ?: chip.lowercase())
            }
        }
    }

    fun search(text: String) {
        if (text.isBlank()) return
        selected.value = ""
        run { RadioApi.search(text.trim()) }
    }

    private fun run(block: suspend () -> List<Track>) {
        job?.cancel()
        stations.value = Load.Loading
        job = viewModelScope.launch {
            stations.value = try { Load.Ok(block()) } catch (e: Exception) { Load.Fail(NET_ERROR) }
        }
    }

    companion object {
        val RADIO_TAGS = linkedMapOf(
            "Pop" to "pop", "Rock" to "rock", "Reguetón" to "reggaeton", "Salsa" to "salsa",
            "Bachata" to "bachata", "Merengue" to "merengue", "Cumbia" to "cumbia",
            "Electrónica" to "electronic", "Jazz" to "jazz", "Clásica" to "classical",
            "Hip hop" to "hip hop", "Cristiana" to "christian", "Noticias" to "news",
        )
    }
}

class ArchiveViewModel : ViewModel() {
    val albums = MutableStateFlow<Load<List<Album>>>(Load.Idle)
    val openAlbum = MutableStateFlow<Album?>(null)
    val albumTracks = MutableStateFlow<Load<List<Track>>>(Load.Idle)
    private var searchJob: Job? = null
    private var albumJob: Job? = null

    init { search("") }

    fun search(text: String) {
        searchJob?.cancel()
        albums.value = Load.Loading
        searchJob = viewModelScope.launch {
            albums.value = try { Load.Ok(ArchiveApi.search(text)) } catch (e: Exception) { Load.Fail(NET_ERROR) }
        }
    }

    fun open(album: Album) {
        openAlbum.value = album
        albumJob?.cancel()
        albumTracks.value = Load.Loading
        albumJob = viewModelScope.launch {
            albumTracks.value = try { Load.Ok(ArchiveApi.tracks(album)) } catch (e: Exception) { Load.Fail(NET_ERROR) }
        }
    }

    fun close() { openAlbum.value = null }
}
