package com.wilmen.musica.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.media3.common.Player
import com.wilmen.musica.player.PlayerUi
import com.wilmen.musica.player.PlayerViewModel

@Composable
fun MiniPlayer(ui: PlayerUi, player: PlayerViewModel, onOpen: () -> Unit) {
    val track = ui.current ?: return
    Surface(color = MaterialTheme.colorScheme.surfaceVariant, modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen)) {
        Column {
            if (!track.isLive && ui.durationMs > 0) {
                LinearProgressIndicator(
                    progress = { (ui.positionMs.toFloat() / ui.durationMs).coerceIn(0f, 1f) },
                    modifier = Modifier.fillMaxWidth().height(2.dp),
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
            Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Artwork(track.artworkUri, 44.dp, icon = if (track.isLive) Icons.Filled.Radio else Icons.Filled.MusicNote)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(track.title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold)
                    Text(if (track.isLive) "● EN VIVO" else track.artist, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.bodySmall, color = if (track.isLive) Color(0xFFF87171) else Color.Gray)
                }
                PlayPauseButton(ui, player, 40.dp)
                IconButton(onClick = player::next) { Icon(Icons.Filled.SkipNext, "Siguiente") }
            }
        }
    }
}

@Composable
private fun PlayPauseButton(ui: PlayerUi, player: PlayerViewModel, size: androidx.compose.ui.unit.Dp) {
    if (ui.isBuffering && !ui.isPlaying) {
        Box(Modifier.size(size), contentAlignment = Alignment.Center) { CircularProgressIndicator(Modifier.size(size * 0.6f), strokeWidth = 2.dp) }
    } else {
        IconButton(onClick = player::togglePlay, modifier = Modifier.size(size)) {
            Icon(if (ui.isPlaying) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (ui.isPlaying) "Pausar" else "Reproducir", Modifier.size(size * 0.7f))
        }
    }
}

@Composable
fun FullPlayer(ui: PlayerUi, player: PlayerViewModel, onClose: () -> Unit) {
    BackHandler(onBack = onClose)
    val track = ui.current ?: run { onClose(); return }
    var dragging by remember { mutableStateOf<Float?>(null) }

    Column(
        Modifier.fillMaxSize()
            .background(Brush.verticalGradient(listOf(Color(0xFF3B2A6B), MaterialTheme.colorScheme.background)))
            .statusBarsPadding().navigationBarsPadding()
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Filled.KeyboardArrowDown, "Cerrar", Modifier.size(32.dp)) }
            Text(if (track.isLive) "Radio en vivo" else "Reproduciendo", Modifier.weight(1f), textAlign = TextAlign.Center, color = Color.LightGray)
            Spacer(Modifier.width(48.dp))
        }
        Spacer(Modifier.weight(1f))
        BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            Artwork(track.artworkUri, minOf(maxWidth, 320.dp), corner = 20.dp,
                icon = if (track.isLive) Icons.Filled.Radio else Icons.Filled.MusicNote)
        }
        Spacer(Modifier.height(32.dp))
        Text(track.title, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold,
            maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        Spacer(Modifier.height(4.dp))
        Text(track.artist, color = Color.LightGray, maxLines = 1, overflow = TextOverflow.Ellipsis)
        ui.error?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = Color(0xFFF87171), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
        }
        Spacer(Modifier.height(24.dp))

        if (track.isLive) {
            Text("● EN VIVO", color = Color(0xFFF87171), fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(24.dp))
        } else {
            val duration = ui.durationMs.coerceAtLeast(1)
            Slider(
                value = dragging ?: (ui.positionMs.toFloat() / duration).coerceIn(0f, 1f),
                onValueChange = { dragging = it },
                onValueChangeFinished = { dragging?.let { player.seekTo((it * duration).toLong()) }; dragging = null },
                colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = MaterialTheme.colorScheme.secondary),
            )
            Row(Modifier.fillMaxWidth()) {
                val shown = dragging?.let { (it * duration).toLong() } ?: ui.positionMs
                Text(formatTime(shown), style = MaterialTheme.typography.bodySmall, color = Color.LightGray)
                Spacer(Modifier.weight(1f))
                Text(if (ui.durationMs > 0) formatTime(ui.durationMs) else "--:--", style = MaterialTheme.typography.bodySmall, color = Color.LightGray)
            }
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = player::toggleShuffle) {
                Icon(Icons.Filled.Shuffle, "Aleatorio", tint = if (ui.shuffle) MaterialTheme.colorScheme.secondary else Color.LightGray)
            }
            IconButton(onClick = player::previous, Modifier.size(56.dp)) { Icon(Icons.Filled.SkipPrevious, "Anterior", Modifier.size(40.dp)) }
            Box(Modifier.size(76.dp).clip(CircleShape).background(AccentBrush), contentAlignment = Alignment.Center) {
                PlayPauseButton(ui, player, 72.dp)
            }
            IconButton(onClick = player::next, Modifier.size(56.dp)) { Icon(Icons.Filled.SkipNext, "Siguiente", Modifier.size(40.dp)) }
            IconButton(onClick = player::cycleRepeat) {
                Icon(
                    if (ui.repeatMode == Player.REPEAT_MODE_ONE) Icons.Filled.RepeatOne else Icons.Filled.Repeat, "Repetir",
                    tint = if (ui.repeatMode != Player.REPEAT_MODE_OFF) MaterialTheme.colorScheme.secondary else Color.LightGray,
                )
            }
        }
        Spacer(Modifier.weight(1f))
    }
}
