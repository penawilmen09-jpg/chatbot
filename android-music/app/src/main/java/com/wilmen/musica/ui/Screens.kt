package com.wilmen.musica.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Album
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.wilmen.musica.data.Album
import com.wilmen.musica.player.PlayerViewModel

// ---------- Mi música (archivos del teléfono) ----------

@Composable
fun LocalScreen(player: PlayerViewModel, vm: LocalViewModel = viewModel()) {
    val context = LocalContext.current
    val permission = if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_AUDIO else Manifest.permission.READ_EXTERNAL_STORAGE
    var granted by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED)
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
    val state by vm.tracks.collectAsStateWithLifecycle()
    val playerUi by player.ui.collectAsStateWithLifecycle()
    var filter by rememberSaveable { mutableStateOf("") }

    LaunchedEffect(granted) { if (granted && state is Load.Idle) vm.load() }

    if (!granted) {
        CenterMessage(
            "Para reproducir las canciones guardadas en tu teléfono, permite el acceso a tu música.",
            "Permitir acceso",
        ) { launcher.launch(permission) }
        return
    }

    Column {
        SearchField("Buscar en mi música", onSearch = { filter = it }, onChange = { filter = it })
        when (val s = state) {
            is Load.Idle, is Load.Loading -> CenterLoading()
            is Load.Fail -> CenterMessage(s.message, "Reintentar") { vm.load() }
            is Load.Ok -> {
                val list = s.data.filter {
                    filter.isBlank() || it.title.contains(filter, true) || it.artist.contains(filter, true)
                }
                if (s.data.isEmpty()) {
                    CenterMessage("No encontramos canciones en tu teléfono. Prueba las pestañas Radio o Gratis para escuchar música por internet.")
                } else {
                    Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("${list.size} canciones", color = Color.Gray, modifier = Modifier.weight(1f))
                        FilledTonalButton(onClick = { if (list.isNotEmpty()) player.play(list, (list.indices).random(), shuffle = true) }) {
                            Icon(Icons.Filled.Shuffle, null); Spacer(Modifier.width(6.dp)); Text("Aleatorio")
                        }
                    }
                    LazyColumn(Modifier.fillMaxSize()) {
                        itemsIndexed(list, key = { _, t -> t.id }) { i, t ->
                            TrackRow(t, playerUi.current?.id == t.id, onClick = { player.play(list, i) })
                        }
                    }
                }
            }
        }
    }
}

// ---------- Radio en vivo ----------

@Composable
fun RadioScreen(player: PlayerViewModel, vm: RadioViewModel = viewModel()) {
    val state by vm.stations.collectAsStateWithLifecycle()
    val selected by vm.selected.collectAsStateWithLifecycle()
    val playerUi by player.ui.collectAsStateWithLifecycle()
    val chips = listOf("Populares", "Mi país") + RadioViewModel.RADIO_TAGS.keys

    Column {
        SearchField("Buscar emisora (ej. La Mega, Caracol…)", onSearch = vm::search)
        ChipsRow(chips, selected, vm::select)
        Spacer(Modifier.height(8.dp))
        when (val s = state) {
            is Load.Idle, is Load.Loading -> CenterLoading()
            is Load.Fail -> CenterMessage(s.message, "Reintentar") { vm.select(selected.ifBlank { "Populares" }) }
            is Load.Ok -> if (s.data.isEmpty()) CenterMessage("No se encontraron emisoras.") else
                LazyColumn(Modifier.fillMaxSize()) {
                    itemsIndexed(s.data, key = { _, t -> t.id }) { i, t ->
                        TrackRow(t, playerUi.current?.id == t.id, onClick = { player.play(s.data, i) }, icon = Icons.Filled.Radio)
                    }
                }
        }
    }
}

// ---------- Música gratis de Internet Archive ----------

private val ARCHIVE_SUGGESTIONS = linkedMapOf(
    "Destacados" to "", "Rock" to "rock", "Electrónica" to "electronic", "Jazz" to "jazz",
    "Hip hop" to "hip hop", "Clásica" to "classical", "Latina" to "latin", "Ambient" to "ambient",
    "Lo-fi" to "lofi", "Blues" to "blues", "Reggae" to "reggae",
)

@Composable
fun ArchiveScreen(player: PlayerViewModel, vm: ArchiveViewModel = viewModel()) {
    val open by vm.openAlbum.collectAsStateWithLifecycle()
    open?.let { album ->
        AlbumScreen(album, player, vm)
        return
    }
    val state by vm.albums.collectAsStateWithLifecycle()
    var chip by rememberSaveable { mutableStateOf("Destacados") }

    Column {
        SearchField("Buscar artista, álbum o género", onSearch = { chip = ""; vm.search(it) })
        ChipsRow(ARCHIVE_SUGGESTIONS.keys.toList(), chip) { chip = it; vm.search(ARCHIVE_SUGGESTIONS[it] ?: it) }
        Text(
            "Música libre y legal de Internet Archive",
            style = MaterialTheme.typography.bodySmall, color = Color.Gray,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp),
        )
        when (val s = state) {
            is Load.Idle, is Load.Loading -> CenterLoading()
            is Load.Fail -> CenterMessage(s.message, "Reintentar") { vm.search(ARCHIVE_SUGGESTIONS[chip] ?: "") }
            is Load.Ok -> if (s.data.isEmpty()) CenterMessage("Sin resultados. Prueba con otra búsqueda.") else
                LazyVerticalGrid(
                    columns = GridCells.Adaptive(150.dp),
                    contentPadding = PaddingValues(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(s.data, key = { it.id }) { album -> AlbumCard(album) { vm.open(album) } }
                }
        }
    }
}

@Composable
private fun AlbumCard(album: Album, onClick: () -> Unit) {
    Column(Modifier.clickable(onClick = onClick)) {
        BoxWithConstraints { Artwork(album.artworkUri, maxWidth, corner = 12.dp, icon = Icons.Filled.Album) }
        Spacer(Modifier.height(6.dp))
        Text(album.title, maxLines = 2, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
        Text(album.artist, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall, color = Color.Gray)
    }
}

@Composable
private fun AlbumScreen(album: Album, player: PlayerViewModel, vm: ArchiveViewModel) {
    BackHandler { vm.close() }
    val state by vm.albumTracks.collectAsStateWithLifecycle()
    val playerUi by player.ui.collectAsStateWithLifecycle()

    Column {
        IconButton(onClick = vm::close, modifier = Modifier.padding(4.dp)) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Volver") }
        Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Artwork(album.artworkUri, 110.dp, corner = 12.dp, icon = Icons.Filled.Album)
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(album.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
                Text(album.artist, color = Color.Gray, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        }
        when (val s = state) {
            is Load.Idle, is Load.Loading -> CenterLoading()
            is Load.Fail -> CenterMessage(s.message, "Reintentar") { vm.open(album) }
            is Load.Ok -> if (s.data.isEmpty()) CenterMessage("Este álbum no tiene canciones en MP3.") else {
                Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(onClick = { player.play(s.data) }) {
                        Icon(Icons.Filled.PlayArrow, null); Spacer(Modifier.width(6.dp)); Text("Reproducir")
                    }
                    FilledTonalButton(onClick = { player.play(s.data, s.data.indices.random(), shuffle = true) }) {
                        Icon(Icons.Filled.Shuffle, null); Spacer(Modifier.width(6.dp)); Text("Aleatorio")
                    }
                }
                LazyColumn(Modifier.fillMaxSize()) {
                    itemsIndexed(s.data, key = { _, t -> t.id }) { i, t ->
                        TrackRow(t, playerUi.current?.id == t.id, onClick = { player.play(s.data, i) })
                    }
                }
            }
        }
    }
}
