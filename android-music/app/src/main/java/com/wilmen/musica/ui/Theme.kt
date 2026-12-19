package com.wilmen.musica.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

val Purple = Color(0xFF8B5CF6)
val Pink = Color(0xFFEC4899)
val Background = Color(0xFF0F0B1A)
val Surface = Color(0xFF1C1630)
val AccentBrush = Brush.linearGradient(listOf(Purple, Pink))

@Composable
fun WilmenTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Purple,
            secondary = Pink,
            background = Background,
            surface = Background,
            surfaceVariant = Surface,
            surfaceContainer = Surface,
            primaryContainer = Color(0xFF3B2A6B),
            onPrimaryContainer = Color.White,
            secondaryContainer = Color(0xFF3B2A6B),
            onSecondaryContainer = Color.White,
        ),
        content = content,
    )
}
