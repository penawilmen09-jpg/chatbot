package com.wilmen.musica

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LibraryMusic
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.wilmen.musica.player.PlayerViewModel
import com.wilmen.musica.ui.*

private enum class Tab(val label: String, val icon: ImageVector) {
    Radio("Radio", Icons.Filled.Radio),
    Free("Gratis", Icons.Filled.Public),
    Local("Mi música", Icons.Filled.LibraryMusic),
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33) {
            registerForActivityResult(ActivityResultContracts.RequestPermission()) {}
                .launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        setContent { WilmenTheme { App() } }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun App(player: PlayerViewModel = viewModel()) {
    var tab by rememberSaveable { mutableStateOf(Tab.Radio) }
    var fullPlayer by rememberSaveable { mutableStateOf(false) }
    val ui by player.ui.collectAsStateWithLifecycle()

    Box(Modifier.fillMaxSize()) {
        Scaffold(
            topBar = {
                TopAppBar(title = { Text("WILMEN Música", fontWeight = FontWeight.Bold) })
            },
            bottomBar = {
                Column {
                    MiniPlayer(ui, player) { fullPlayer = true }
                    NavigationBar {
                        Tab.entries.forEach { t ->
                            NavigationBarItem(
                                selected = tab == t, onClick = { tab = t },
                                icon = { Icon(t.icon, null) }, label = { Text(t.label) },
                            )
                        }
                    }
                }
            },
        ) { padding ->
            Box(Modifier.padding(padding).fillMaxSize()) {
                when (tab) {
                    Tab.Radio -> RadioScreen(player)
                    Tab.Free -> ArchiveScreen(player)
                    Tab.Local -> LocalScreen(player)
                }
            }
        }
        AnimatedVisibility(
            visible = fullPlayer && ui.current != null,
            enter = slideInVertically { it }, exit = slideOutVertically { it },
        ) {
            Surface(Modifier.fillMaxSize()) { FullPlayer(ui, player) { fullPlayer = false } }
        }
    }
}
