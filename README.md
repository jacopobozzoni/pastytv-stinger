# PASTYTV_ — Transizione stinger per OBS

Transizione animata (stinger) per il canale [twitch.tv/pastytv_](https://www.twitch.tv/pastytv_), con logo, colori e font in stile canale e sound design incluso.

| File | Formato | Uso |
|---|---|---|
| `PASTYTV_stinger.webm` | 1920×1080, 60 fps, 3,4 s, con trasparenza e audio | Twitch / OBS orizzontale |
| `PASTYTV_stinger_verticale.webm` | 1080×1920, 60 fps, 3,4 s, con trasparenza e audio | TikTok / OBS verticale |
| `anteprima.mp4`, `anteprima_verticale.mp4` | MP4 | Solo per vedere l'effetto |

## Download

Scarica i file dalla pagina **Releases** (a destra nel repository), oppure scarica tutto con **Code → Download ZIP**.

## Configurazione in OBS

1. Nel pannello **Transizioni scena** clicca **+** e scegli **Stinger**.
2. In **File video** seleziona `PASTYTV_stinger.webm` (oppure la versione verticale se il canvas è 1080×1920).
3. **Tipo di punto di transizione:** Tempo (millisecondi).
4. **Punto di transizione:** `1700` ms (lo schermo è coperto del tutto tra circa 950 e 2450 ms).
5. **Monitoraggio audio:** "Solo output" (oppure "Monitoraggio e output" per sentirlo anche in cuffia).

## Modificare l'animazione

- `stinger.html` contiene l'animazione (canvas JavaScript). Aprila con `?play` alla fine dell'indirizzo per vederla in loop, e con `?play&v` per la versione verticale.
- `sfx.js` genera il sound design: `node sfx.js sfx.wav`.
- Il video si ottiene renderizzando i fotogrammi con un browser headless (`window.renderFrame(t)`) e codificandoli con ffmpeg in VP9 con canale alfa (`-c:v libvpx-vp9 -pix_fmt yuva420p`).

## Crediti

- Logo e banner: canale Twitch pastytv_.
- Font: [Orbitron](https://fonts.google.com/specimen/Orbitron), licenza SIL Open Font License (`fonts/OFL.txt`).
