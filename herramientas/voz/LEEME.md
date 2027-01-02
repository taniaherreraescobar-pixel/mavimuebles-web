# Poner voz a un video

Toma una voz ya grabada (de ElevenLabs o de una persona) y pone cada frase en su escena. Baja la música mientras hablan y no vuelve a comprimir la imagen.

```bash
uv run herramientas/voz/doblar.py herramientas/voz/promocional.json voz.mp3 video.mp4 video-con-voz.mp4
```

1. Escribe el texto con una pausa (`[pause]`) entre frases y genera la voz. Usa "Mavi Muebles" en dos palabras, o lo lee mal.
2. En `cortes` anota de qué segundo a qué segundo está cada frase en la grabación. Las pausas salen con `ffmpeg -i voz.mp3 -af silencedetect=n=-38dB:d=0.22 -f null -`.
3. En `lugares` anota desde cuándo y hasta cuándo cabe cada frase en el video. Si no cabe, el programa la apura hasta un 15 %; más que eso se niega y hay que acortar el texto.

`promocional.json` es el del video promocional de 25 segundos y `disena.json`, el de "Comienza a diseñar". Cada grabación nueva cambia los `cortes`; los `lugares` sirven siempre.

La voz es hecha con IA: al publicar en Instagram se activa la etiqueta de IA.
