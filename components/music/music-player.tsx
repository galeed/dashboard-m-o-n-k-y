"use client"

import "./music-player.css"
import { useEffect, useMemo, useRef, useState } from "react"
import { parseBlob } from "music-metadata-browser"
import { AudioLines, Disc3, Gauge, Headphones, ListMusic, Pause, Play, Repeat2, Settings2, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Upload, Volume2, Waves } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { OrientationToggle } from "@/components/ui/orientation-toggle"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Track = { title: string; artist: string; album: string; time: string; quality: string; cover: string; url?: string; fileName?: string }
type PresetName = "Neutral" | "Bass boost" | "Bass reducer" | "Vocal clarity" | "Rock" | "Jazz" | "Classical" | "Electronic" | "Loudness" | "Podcast" | "Night mode" | "Custom"
type Locale = "es" | "en" | "fr" | "pt" | "it" | "ru" | "zh"
type DeckGraph = { filters: BiquadFilterNode[]; gain: GainNode }

const starterTracks: Track[] = [
  { title: "Everything In Its Right Place", artist: "Radiohead", album: "Kid A", time: "4:11", quality: "24-bit / 44.1 kHz", cover: "#c6b6a2" },
  { title: "Teardrop", artist: "Massive Attack", album: "Mezzanine", time: "5:30", quality: "24-bit / 96 kHz", cover: "#4d5a58" },
  { title: "Angel", artist: "Massive Attack", album: "Mezzanine", time: "6:19", quality: "24-bit / 96 kHz", cover: "#4d5a58" },
  { title: "Roads", artist: "Portishead", album: "Dummy", time: "5:02", quality: "24-bit / 48 kHz", cover: "#8b7668" },
]
const bars = Array.from({ length: 46 }, (_, index) => 18 + ((index * 17) % 62))
const frequencies = ["32", "64", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"]
const supportedTypes = ".wav,.flac,.mp3,.m4a,.aac,.ogg,.opus,audio/wav,audio/flac,audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/opus"
const presets: Record<PresetName, number[]> = {
  Neutral: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "Bass boost": [7, 6, 5, 3, 1, 0, 0, 0, 1, 2], "Bass reducer": [-6, -5, -4, -2, 0, 0, 1, 2, 2, 2], "Vocal clarity": [-2, -1, 0, 2, 4, 5, 4, 2, 0, -1], Rock: [5, 4, 2, 0, -2, 1, 3, 4, 5, 5], Jazz: [3, 2, 0, -1, -2, 0, 2, 3, 4, 4], Classical: [4, 3, 2, 1, -1, -1, 1, 3, 4, 5], Electronic: [5, 3, 0, -2, 2, 4, 3, 2, 4, 5], Loudness: [6, 5, 3, 1, 0, 0, 1, 3, 5, 6], Podcast: [-3, -2, 0, 4, 6, 5, 3, 0, -2, -3], "Night mode": [-4, -3, -2, 1, 3, 3, 2, 0, -2, -4], Custom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
}

const messages: Record<Locale, Record<string, string>> = {
  es: { orientHorizontal: "Girar a horizontal", orientVertical: "Girar a vertical", settings: "Ajustes", import: "Añadir pistas", reading: "Leyendo metadatos…", equalizer: "Ecualizador", crossfade: "Fundido entre pistas", off: "Desactivado", seconds: "seg", language: "Idioma", privacy: "Los archivos se procesan localmente. Los metadatos se leen en tu navegador.", ready: "Biblioteca local lista", localLibrary: "Biblioteca local", tracks: "pistas", studio: "Reproductor de estudio", localFile: "Archivo local", preview: "Vista previa", progress: "Progreso de reproducción", volume: "Volumen", shuffle: "Aleatorio", previous: "Pista anterior", pause: "Pausar", play: "Reproducir", next: "Pista siguiente", repeat: "Repetir", queue: "Cola", leftChannel: "CANAL IZQUIERDO / 01", rightChannel: "CANAL DERECHO / 02", master: "MAESTRO 0.0 dB", eqEffects: "Efectos de ecualización", close: "Cerrar", preset: "Preajuste de ecualizador", preamp: "Preamplificador", output: "Salida", effects: "Efectos", imported: "pistas locales añadidas con metadatos", failed: "No se pudieron leer algunos archivos de audio", chooseFile: "Selecciona un archivo local para iniciar la reproducción", track: "pista", tracksNoun: "pistas", custom: "Personalizado", neutral: "Neutro", "Bass boost": "Realce de graves", "Bass reducer": "Reducción de graves", "Vocal clarity": "Claridad vocal", Rock: "Rock", Jazz: "Jazz", Classical: "Clásica", Electronic: "Electrónica", Loudness: "Sonoridad", Podcast: "Podcast", "Night mode": "Modo nocturno" },
  en: { orientHorizontal: "Rotate to landscape", orientVertical: "Rotate to portrait", settings: "Settings", import: "Add tracks", reading: "Reading metadata…", equalizer: "Equalizer", crossfade: "Track crossfade", off: "Off", seconds: "sec", language: "Language", privacy: "Files are processed locally. Metadata is read in your browser.", ready: "Local library ready", localLibrary: "Local library", tracks: "tracks", studio: "Studio transport", localFile: "Local file", preview: "Library preview", progress: "Playback progress", volume: "Volume", shuffle: "Shuffle", previous: "Previous track", pause: "Pause", play: "Play", next: "Next track", repeat: "Repeat", queue: "Queue", leftChannel: "LEFT CHANNEL / 01", rightChannel: "RIGHT CHANNEL / 02", master: "MASTER 0.0 dB", eqEffects: "Equalizer effects", close: "Close", preset: "Equalizer preset", preamp: "Preamp", output: "Output", effects: "Effects", imported: "local tracks imported with metadata", failed: "Could not read one or more audio files", chooseFile: "Choose a local file to start playback", track: "track", tracksNoun: "tracks", custom: "Custom", neutral: "Neutral", "Bass boost": "Bass boost", "Bass reducer": "Bass reducer", "Vocal clarity": "Vocal clarity", Rock: "Rock", Jazz: "Jazz", Classical: "Classical", Electronic: "Electronic", Loudness: "Loudness", Podcast: "Podcast", "Night mode": "Night mode" },
  fr: { orientHorizontal: "Passer en paysage", orientVertical: "Passer en portrait", settings: "Paramètres", import: "Ajouter des pistes", reading: "Lecture des métadonnées…", equalizer: "Égaliseur", crossfade: "Fondu entre les pistes", off: "Désactivé", seconds: "s", language: "Langue", privacy: "Les fichiers sont traités localement. Les métadonnées sont lues dans votre navigateur.", ready: "Bibliothèque locale prête", localLibrary: "Bibliothèque locale", tracks: "pistes", studio: "Lecteur studio", localFile: "Fichier local", preview: "Aperçu", progress: "Progression de lecture", volume: "Volume", shuffle: "Aléatoire", previous: "Piste précédente", pause: "Pause", play: "Lecture", next: "Piste suivante", repeat: "Répéter", queue: "File d’attente", leftChannel: "CANAL GAUCHE / 01", rightChannel: "CANAL DROIT / 02", master: "MASTER 0.0 dB", eqEffects: "Effets d’égalisation", close: "Fermer", preset: "Préréglage d’égaliseur", preamp: "Préampli", output: "Sortie", effects: "Effets", imported: "pistes locales importées avec métadonnées", failed: "Impossible de lire certains fichiers audio", chooseFile: "Choisissez un fichier local pour démarrer", track: "piste", tracksNoun: "pistes", custom: "Personnalisé", neutral: "Neutre", "Bass boost": "Renfort des basses", "Bass reducer": "Réduction des basses", "Vocal clarity": "Clarté vocale", Rock: "Rock", Jazz: "Jazz", Classical: "Classique", Electronic: "Électronique", Loudness: "Loudness", Podcast: "Podcast", "Night mode": "Mode nuit" },
  pt: { orientHorizontal: "Girar para paisagem", orientVertical: "Girar para retrato", settings: "Configurações", import: "Adicionar faixas", reading: "Lendo metadados…", equalizer: "Equalizador", crossfade: "Transição entre faixas", off: "Desativado", seconds: "s", language: "Idioma", privacy: "Os arquivos são processados localmente. Os metadados são lidos no navegador.", ready: "Biblioteca local pronta", localLibrary: "Biblioteca local", tracks: "faixas", studio: "Reprodutor de estúdio", localFile: "Arquivo local", preview: "Prévia", progress: "Progresso da reprodução", volume: "Volume", shuffle: "Aleatório", previous: "Faixa anterior", pause: "Pausar", play: "Reproduzir", next: "Próxima faixa", repeat: "Repetir", queue: "Fila", leftChannel: "CANAL ESQUERDO / 01", rightChannel: "CANAL DIREITO / 02", master: "MASTER 0.0 dB", eqEffects: "Efeitos do equalizador", close: "Fechar", preset: "Predefinição do equalizador", preamp: "Pré-amplificador", output: "Saída", effects: "Efeitos", imported: "faixas locais importadas com metadados", failed: "Não foi possível ler alguns arquivos de áudio", chooseFile: "Selecione um arquivo local para começar", track: "faixa", tracksNoun: "faixas", custom: "Personalizado", neutral: "Neutro", "Bass boost": "Reforço de graves", "Bass reducer": "Redução de graves", "Vocal clarity": "Clareza vocal", Rock: "Rock", Jazz: "Jazz", Classical: "Clássica", Electronic: "Eletrônica", Loudness: "Loudness", Podcast: "Podcast", "Night mode": "Modo noturno" },
  it: { orientHorizontal: "Ruota in orizzontale", orientVertical: "Ruota in verticale", settings: "Impostazioni", import: "Aggiungi brani", reading: "Lettura metadati…", equalizer: "Equalizzatore", crossfade: "Dissolvenza tra brani", off: "Disattivato", seconds: "s", language: "Lingua", privacy: "I file vengono elaborati localmente. I metadati sono letti nel browser.", ready: "Libreria locale pronta", localLibrary: "Libreria locale", tracks: "brani", studio: "Lettore studio", localFile: "File locale", preview: "Anteprima", progress: "Avanzamento riproduzione", volume: "Volume", shuffle: "Casuale", previous: "Brano precedente", pause: "Pausa", play: "Riproduci", next: "Brano successivo", repeat: "Ripeti", queue: "Coda", leftChannel: "CANALE SINISTRO / 01", rightChannel: "CANALE DESTRO / 02", master: "MASTER 0.0 dB", eqEffects: "Effetti equalizzatore", close: "Chiudi", preset: "Preset equalizzatore", preamp: "Preamp", output: "Uscita", effects: "Effetti", imported: "brani locali importati con metadati", failed: "Impossibile leggere alcuni file audio", chooseFile: "Seleziona un file locale per iniziare", track: "brano", tracksNoun: "brani", custom: "Personalizzato", neutral: "Neutro", "Bass boost": "Rinforzo bassi", "Bass reducer": "Riduzione bassi", "Vocal clarity": "Chiarezza vocale", Rock: "Rock", Jazz: "Jazz", Classical: "Classica", Electronic: "Elettronica", Loudness: "Loudness", Podcast: "Podcast", "Night mode": "Modalità notturna" },
  ru: { orientHorizontal: "Альбомная ориентация", orientVertical: "Книжная ориентация", settings: "Настройки", import: "Добавить треки", reading: "Чтение метаданных…", equalizer: "Эквалайзер", crossfade: "Плавный переход", off: "Выкл.", seconds: "с", language: "Язык", privacy: "Файлы обрабатываются локально. Метаданные читаются в браузере.", ready: "Локальная медиатека готова", localLibrary: "Локальная медиатека", tracks: "треков", studio: "Студийный плеер", localFile: "Локальный файл", preview: "Предпросмотр", progress: "Ход воспроизведения", volume: "Громкость", shuffle: "Перемешать", previous: "Предыдущий трек", pause: "Пауза", play: "Воспроизвести", next: "Следующий трек", repeat: "Повтор", queue: "Очередь", leftChannel: "ЛЕВЫЙ КАНАЛ / 01", rightChannel: "ПРАВЫЙ КАНАЛ / 02", master: "МАСТЕР 0.0 дБ", eqEffects: "Эффекты эквалайзера", close: "Закрыть", preset: "Пресет эквалайзера", preamp: "Предусилитель", output: "Выход", effects: "Эффекты", imported: "локальных треков добавлено с метаданными", failed: "Не удалось прочитать некоторые аудиофайлы", chooseFile: "Выберите локальный файл для воспроизведения", track: "трек", tracksNoun: "треков", custom: "Настраиваемый", neutral: "Нейтральный", "Bass boost": "Усиление басов", "Bass reducer": "Уменьшение басов", "Vocal clarity": "Чёткость вокала", Rock: "Рок", Jazz: "Джаз", Classical: "Классика", Electronic: "Электроника", Loudness: "Громкость", Podcast: "Подкаст", "Night mode": "Ночной режим" },
  zh: { orientHorizontal: "切换为横屏", orientVertical: "切换为竖屏", settings: "设置", import: "添加曲目", reading: "正在读取元数据…", equalizer: "均衡器", crossfade: "曲目交叉淡化", off: "关闭", seconds: "秒", language: "语言", privacy: "文件仅在本地处理，元数据由浏览器读取。", ready: "本地曲库已就绪", localLibrary: "本地曲库", tracks: "首曲目", studio: "录音室播放器", localFile: "本地文件", preview: "曲库试听", progress: "播放进度", volume: "音量", shuffle: "随机播放", previous: "上一首", pause: "暂停", play: "播放", next: "下一首", repeat: "循环播放", queue: "播放队列", leftChannel: "左声道 / 01", rightChannel: "右声道 / 02", master: "主控 0.0 dB", eqEffects: "均衡器效果", close: "关闭", preset: "均衡器预设", preamp: "前置放大", output: "输出", effects: "效果", imported: "首本地曲目已导入并读取元数据", failed: "无法读取一个或多个音频文件", chooseFile: "选择本地文件以开始播放", track: "首曲目", tracksNoun: "首曲目", custom: "自定义", neutral: "均衡", "Bass boost": "低音增强", "Bass reducer": "低音减弱", "Vocal clarity": "人声清晰", Rock: "摇滚", Jazz: "爵士", Classical: "古典", Electronic: "电子", Loudness: "响度", Podcast: "播客", "Night mode": "夜间模式" },
}
const localeNames: Record<Locale, string> = { es: "Español", en: "English", fr: "Français", pt: "Português", it: "Italiano", ru: "Русский", zh: "简体中文" }
const missingArtist: Record<Locale, string> = { es: "Artista desconocido", en: "Unknown artist", fr: "Artiste inconnu", pt: "Artista desconhecido", it: "Artista sconosciuto", ru: "Неизвестный исполнитель", zh: "未知艺术家" }

function Visualizer({ mirrored = false, label }: { mirrored?: boolean; label: string }) { return <div className={`flex h-full items-center justify-center gap-1 ${mirrored ? "flex-row-reverse" : ""}`} aria-label={label}>{bars.map((height, index) => <span key={index} className="w-1 rounded-full bg-primary/70 animate-spectrum" style={{ height: `${height}%`, animationDelay: `${index * -70}ms`, opacity: index % 4 === 0 ? 0.38 : 0.8 }} />)}</div> }
function AlbumArtwork({ track }: { track: Track }) { return <div className="relative aspect-square w-full max-w-[22rem] overflow-hidden border border-border bg-card shadow-2xl">{track.cover.startsWith("data:") ? <img src={track.cover} alt="" aria-hidden="true" className="absolute inset-0 size-full object-cover" /> : <div className="absolute inset-0" style={{ backgroundColor: track.cover }} />}<div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_24%,rgba(255,255,255,.75),transparent_21%),linear-gradient(135deg,transparent_34%,rgba(0,0,0,.75)_35%,rgba(0,0,0,.08)_67%,rgba(255,255,255,.22)_68%,transparent_69%)]" /><div className="absolute inset-x-0 bottom-0 p-5 text-background mix-blend-hard-light"><p className="font-display text-4xl leading-none tracking-tight">{track.album.toUpperCase()}</p><p className="mt-2 font-mono text-[10px] uppercase tracking-[0.32em]">{track.artist}</p></div><div className="absolute right-5 top-5 rounded-full border border-background/40 p-2 text-background/70"><Disc3 className="size-5" /></div></div> }

export default function MusicPlayer() {
  const [tracks, setTracks] = useState(starterTracks)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState([0])
  const [volume, setVolume] = useState([78])
  const [showQueue, setShowQueue] = useState(false)
  const [showEq, setShowEq] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [importing, setImporting] = useState(false)
  const [locale, setLocale] = useState<Locale>("es")
  const [status, setStatus] = useState(messages.es.ready)
  const [preset, setPreset] = useState<PresetName>("Neutral")
  const [eqValues, setEqValues] = useState(presets.Neutral)
  const [crossfade, setCrossfade] = useState([0])
  const inputRef = useRef<HTMLInputElement>(null)
  const audioARef = useRef<HTMLAudioElement>(null)
  const audioBRef = useRef<HTMLAudioElement>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const deckGraphRef = useRef<[DeckGraph | null, DeckGraph | null]>([null, null])
  const outputGainRef = useRef<GainNode | null>(null)
  const activeDeckRef = useRef<0 | 1>(0)
  const resumeRef = useRef(false)
  const skipTrackLoadRef = useRef(false)
  const transitionRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const transitionIdRef = useRef(0)
  const transitionScheduledRef = useRef(false)
  const t = messages[locale]
  const track = tracks[currentIndex]
  const getDeckAudio = (deck: 0 | 1) => deck === 0 ? audioARef.current : audioBRef.current
  const getActiveAudio = () => getDeckAudio(activeDeckRef.current)
  const durationSeconds = getActiveAudio()?.duration || 247
  const elapsed = useMemo(() => `${Math.floor((durationSeconds * progress[0]) / 100 / 60)}:${String(Math.floor((durationSeconds * progress[0]) / 100) % 60).padStart(2, "0")}`, [progress, durationSeconds])

  const setupAudioGraph = (audio: HTMLAudioElement, deck: 0 | 1) => {
    if (deckGraphRef.current[deck]) return deckGraphRef.current[deck]
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return null
    const context = contextRef.current ?? new AudioContextClass()
    contextRef.current = context
    if (!outputGainRef.current) {
      const outputGain = context.createGain()
      outputGain.gain.value = volume[0] / 100
      outputGain.connect(context.destination)
      outputGainRef.current = outputGain
    }
    const source = context.createMediaElementSource(audio)
    const filters = frequencies.map((frequency, index) => {
      const filter = context.createBiquadFilter()
      filter.type = index === 0 ? "lowshelf" : index === frequencies.length - 1 ? "highshelf" : "peaking"
      filter.frequency.value = Number(frequency.replace("k", "000"))
      filter.Q.value = 1
      filter.gain.value = eqValues[index]
      return filter
    })
    const gain = context.createGain()
    gain.gain.value = activeDeckRef.current === deck ? 1 : 0
    let audioNode: AudioNode = source
    filters.forEach((filter) => { audioNode.connect(filter); audioNode = filter })
    audioNode.connect(gain).connect(outputGainRef.current)
    const graph = { filters, gain }
    deckGraphRef.current[deck] = graph
    return graph
  }

  const cancelPendingTransition = () => {
    transitionIdRef.current += 1
    if (transitionRef.current) clearTimeout(transitionRef.current)
    transitionRef.current = null
    transitionScheduledRef.current = false
    const inactiveDeck = activeDeckRef.current === 0 ? 1 : 0
    getDeckAudio(inactiveDeck)?.pause()
    const context = contextRef.current
    const inactiveGain = deckGraphRef.current[inactiveDeck]?.gain.gain
    const activeGain = deckGraphRef.current[activeDeckRef.current]?.gain.gain
    if (context && inactiveGain && activeGain) {
      inactiveGain.cancelScheduledValues(context.currentTime)
      inactiveGain.setValueAtTime(0, context.currentTime)
      activeGain.cancelScheduledValues(context.currentTime)
      activeGain.setValueAtTime(1, context.currentTime)
    }
  }

  const playTrackAt = (index: number) => {
    if (index < 0 || index >= tracks.length) return
    cancelPendingTransition()
    const targetTrack = tracks[index]
    const outgoingDeck = activeDeckRef.current
    const incomingDeck = outgoingDeck === 0 ? 1 : 0
    const outgoing = getDeckAudio(outgoingDeck)
    const incoming = getDeckAudio(incomingDeck)
    const outgoingGraph = outgoing ? setupAudioGraph(outgoing, outgoingDeck) : null
    const incomingGraph = incoming ? setupAudioGraph(incoming, incomingDeck) : null
    const context = contextRef.current

    if (playing && crossfade[0] > 0 && targetTrack.url && incoming && outgoing && outgoingGraph && incomingGraph && context && index !== currentIndex) {
      const transitionId = transitionIdRef.current
      incoming.pause()
      incoming.src = targetTrack.url
      incoming.load()
      let started = false
      const beginCrossfade = () => {
        if (started || transitionId !== transitionIdRef.current) return
        started = true
        void (async () => {
          try {
            await context.resume()
            await incoming.play()
            if (transitionId !== transitionIdRef.current) { incoming.pause(); return }
            const now = context.currentTime
            outgoingGraph.gain.gain.cancelScheduledValues(now)
            incomingGraph.gain.gain.cancelScheduledValues(now)
            outgoingGraph.gain.gain.setValueAtTime(outgoingGraph.gain.gain.value, now)
            incomingGraph.gain.gain.setValueAtTime(0, now)
            outgoingGraph.gain.gain.linearRampToValueAtTime(0, now + crossfade[0])
            incomingGraph.gain.gain.linearRampToValueAtTime(1, now + crossfade[0])
            transitionScheduledRef.current = true
            transitionRef.current = setTimeout(() => {
              if (transitionId !== transitionIdRef.current) return
              outgoing.pause()
              activeDeckRef.current = incomingDeck
              skipTrackLoadRef.current = true
              setCurrentIndex(index)
              setProgress([0])
              setPlaying(true)
              transitionScheduledRef.current = false
              transitionRef.current = null
            }, crossfade[0] * 1000)
          } catch {
            if (transitionId !== transitionIdRef.current) return
            transitionScheduledRef.current = false
            resumeRef.current = true
            setCurrentIndex(index)
            setProgress([0])
          }
        })()
      }
      incoming.addEventListener("canplay", beginCrossfade, { once: true })
      if (incoming.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) beginCrossfade()
      transitionScheduledRef.current = true
      return
    }

    transitionScheduledRef.current = false
    resumeRef.current = playing
    setCurrentIndex(index)
    setProgress([0])
  }
  const next = () => playTrackAt((currentIndex + 1) % tracks.length)
  const previous = () => playTrackAt((currentIndex - 1 + tracks.length) % tracks.length)

  useEffect(() => {
    const audio = getActiveAudio()
    if (!audio) return
    if (skipTrackLoadRef.current) {
      skipTrackLoadRef.current = false
      return
    }
    audio.pause()
    if (track.url) audio.src = track.url
    else audio.removeAttribute("src")
    audio.load()
    if (resumeRef.current) {
      setupAudioGraph(audio, activeDeckRef.current)
      void contextRef.current?.resume()
      void audio.play().then(() => setPlaying(true)).catch(() => { setPlaying(false); setStatus(t.chooseFile) })
      resumeRef.current = false
    }
  }, [currentIndex, track.url])
  useEffect(() => {
    deckGraphRef.current.forEach((graph) => graph?.filters.forEach((filter, index) => { filter.gain.value = eqValues[index] }))
  }, [eqValues])
  useEffect(() => {
    if (outputGainRef.current && contextRef.current) outputGainRef.current.gain.setTargetAtTime(volume[0] / 100, contextRef.current.currentTime, 0.015)
  }, [volume])
  useEffect(() => {
    document.documentElement.lang = locale
    setStatus((current) => current === messages.es.ready || current === messages.en.ready ? t.ready : current)
  }, [locale, t.ready])
  useEffect(() => {
    const audio = getActiveAudio()
    if (!audio || typeof navigator === "undefined" || !("mediaSession" in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: track.album })
    navigator.mediaSession.setActionHandler("play", () => void audio.play().then(() => setPlaying(true)))
    navigator.mediaSession.setActionHandler("pause", () => { audio.pause(); setPlaying(false) })
    navigator.mediaSession.setActionHandler("previoustrack", previous)
    navigator.mediaSession.setActionHandler("nexttrack", next)
    return () => { ["play", "pause", "previoustrack", "nexttrack"].forEach((action) => navigator.mediaSession.setActionHandler(action as MediaSessionAction, null)) }
  }, [track.title, track.artist, track.album, currentIndex, playing, crossfade, tracks.length])
  useEffect(() => () => {
    transitionIdRef.current += 1
    if (transitionRef.current) clearTimeout(transitionRef.current)
    audioARef.current?.pause()
    audioBRef.current?.pause()
    contextRef.current?.close()
  }, [])

  const setPlayback = async () => {
    const audio = getActiveAudio()
    if (!audio) return
    if (playing) {
      cancelPendingTransition()
      audioARef.current?.pause()
      audioBRef.current?.pause()
      setPlaying(false)
    } else {
      setupAudioGraph(audio, activeDeckRef.current)
      await contextRef.current?.resume()
      void audio.play().then(() => setPlaying(true)).catch(() => setStatus(t.chooseFile))
    }
  }
  const onProgress = (value: number[]) => {
    setProgress(value)
    const audio = getActiveAudio()
    if (audio?.duration) audio.currentTime = audio.duration * value[0] / 100
  }
  const applyPreset = (name: PresetName) => { setPreset(name); setEqValues(presets[name]) }
  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setImporting(true)
    setStatus(`${t.reading} (${files.length})`)
    try {
      const imported = await Promise.all(Array.from(files).map(async (file): Promise<Track> => {
        const metadata = await parseBlob(file)
        const { common, format } = metadata
        const picture = common.picture?.[0]
        const seconds = format.duration || 0
        return { title: common.title || file.name.replace(/\.[^/.]+$/, ""), artist: common.artist || missingArtist[locale], album: common.album || t.localLibrary, time: `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`, quality: `${format.bitsPerSample || 16}-bit / ${((format.sampleRate || 44100) / 1000).toFixed(1)} kHz`, cover: picture ? `data:${picture.format};base64,${uint8ToBase64(picture.data)}` : "#26343b", url: URL.createObjectURL(file), fileName: file.name }
      }))
      cancelPendingTransition()
      audioARef.current?.pause()
      audioBRef.current?.pause()
      setTracks((current) => [...imported, ...current])
      setCurrentIndex(0)
      setProgress([0])
      setPlaying(false)
      resumeRef.current = false
      setStatus(`${imported.length} ${t.imported}`)
    } catch { setStatus(t.failed) }
    finally { setImporting(false); if (inputRef.current) inputRef.current.value = "" }
  }
  const presetName = (name: string) => name === "Neutral" ? t.neutral : name === "Custom" ? t.custom : t[name] || name

  return <main className="min-h-screen overflow-hidden bg-background text-foreground">
    <input ref={inputRef} type="file" accept={supportedTypes} multiple aria-label={t.import} className="sr-only" onChange={(event) => void importFiles(event.target.files)} />
    <audio ref={audioARef} preload="auto" aria-hidden="true" onTimeUpdate={(event) => { const audio = event.currentTarget; if (activeDeckRef.current !== 0) return; if (audio.duration) { setProgress([audio.currentTime / audio.duration * 100]); if (playing && crossfade[0] > 0 && !transitionScheduledRef.current && audio.duration - audio.currentTime <= crossfade[0]) { transitionScheduledRef.current = true; next() } } }} onLoadedMetadata={() => { if (activeDeckRef.current === 0) setProgress([0]) }} onEnded={() => { if (activeDeckRef.current === 0 && !transitionScheduledRef.current) next() }} />
    <audio ref={audioBRef} preload="auto" aria-hidden="true" onTimeUpdate={(event) => { const audio = event.currentTarget; if (activeDeckRef.current !== 1) return; if (audio.duration) { setProgress([audio.currentTime / audio.duration * 100]); if (playing && crossfade[0] > 0 && !transitionScheduledRef.current && audio.duration - audio.currentTime <= crossfade[0]) { transitionScheduledRef.current = true; next() } } }} onLoadedMetadata={() => { if (activeDeckRef.current === 1) setProgress([0]) }} onEnded={() => { if (activeDeckRef.current === 1 && !transitionScheduledRef.current) next() }} />
    <header className="flex h-16 items-center justify-between border-b border-border/70 px-4 md:px-8">
      <div className="flex items-center gap-3"><div className="flex size-8 items-center justify-center bg-primary text-primary-foreground"><Waves className="size-4" /></div><span className="font-display text-xl tracking-tight">MEOW / <span className="text-primary">AUDIO APP 2</span></span></div>
      <div className="hidden items-center gap-6 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground md:flex"><span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-success" />{status}</span><span>{t.localLibrary} · {tracks.length} {t.tracks}</span></div>
      <div className="flex items-center gap-2"><OrientationToggle labels={{ horizontal: t.orientHorizontal, vertical: t.orientVertical }} /><div className="relative">
        <Button variant="outline" size="icon" className="size-10" aria-label={t.settings} aria-expanded={showSettings} onClick={() => setShowSettings((open) => !open)}><Settings2 className="size-4" /></Button>
        {showSettings && <Card className="absolute right-0 top-12 z-20 w-72 max-w-[calc(100vw-2rem)] border-border bg-card shadow-xl"><CardHeader className="pb-3"><CardTitle className="font-display text-lg">{t.settings.toUpperCase()}</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
          <label className="flex flex-col gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground" htmlFor="app-language">{t.language}<select id="app-language" value={locale} onChange={(event) => setLocale(event.target.value as Locale)} className="h-10 border border-border bg-background px-3 font-sans text-sm normal-case tracking-normal text-foreground">{Object.entries(localeNames).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
          <Button variant="outline" className="min-h-11 justify-start gap-2" onClick={() => inputRef.current?.click()} disabled={importing}><Upload className="size-4" />{importing ? t.reading : t.import}</Button>
          <Button variant="outline" className="min-h-11 justify-start gap-2" onClick={() => { setShowEq(true); setShowSettings(false) }}><SlidersHorizontal className="size-4" />{t.equalizer}</Button>
          <Separator />
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider"><label htmlFor="crossfade">{t.crossfade}</label><span className="text-primary">{crossfade[0] === 0 ? t.off : `${crossfade[0]} ${t.seconds}`}</span></div>
          <Slider id="crossfade" value={crossfade} min={0} max={12} step={1} onValueChange={setCrossfade} aria-label={t.crossfade} />
          <p className="font-mono text-[9px] leading-relaxed text-muted-foreground">{t.privacy}</p>
        </CardContent></Card>}
      </div></div>
    </header>
    <Dialog open={showEq} onOpenChange={setShowEq}><DialogContent closeLabel={t.close} className="max-h-[90dvh] overflow-y-auto border-border bg-card text-foreground sm:max-w-xl"><DialogHeader><DialogTitle className="flex items-center gap-2 font-display text-lg uppercase tracking-[0.2em]"><SlidersHorizontal className="size-4 text-primary" />{t.eqEffects}</DialogTitle><DialogDescription>{t.equalizer}</DialogDescription></DialogHeader>
      <div className="flex items-center justify-between gap-3"><label htmlFor="eq-preset" className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t.preset}</label><select id="eq-preset" value={preset} onChange={(event) => applyPreset(event.target.value as PresetName)} className="h-10 max-w-[65%] border border-border bg-background px-2 font-mono text-xs uppercase tracking-wider">{Object.keys(presets).map((name) => <option key={name} value={name}>{presetName(name)}</option>)}</select></div>
      <div className="grid grid-cols-5 gap-4 pt-3 sm:grid-cols-10 sm:gap-2">{frequencies.map((frequency, index) => <div key={frequency} className="flex min-w-0 flex-col items-center gap-2"><span className="font-mono text-[9px] text-muted-foreground">{eqValues[index] > 0 ? "+" : ""}{eqValues[index]}</span><div className="flex h-24 items-center"><Slider orientation="vertical" value={[eqValues[index] + 12]} min={0} max={24} step={1} onValueChange={([value]) => { setPreset("Custom"); setEqValues((current) => current.map((item, itemIndex) => itemIndex === index ? value - 12 : item)) }} className="h-20" aria-label={`${frequency} Hz`} /></div><span className="font-mono text-[9px] text-muted-foreground">{frequency}</span></div>)}</div>
      <Separator /><div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground"><span>{t.preamp} <strong className="text-foreground">0.0 dB</strong></span><span>{t.output} <strong className="text-success">-0.2 dB</strong></span><span>{t.effects} <strong className="text-foreground">{presetName(preset)}</strong></span></div>
    </DialogContent></Dialog>
    <div className="grid min-h-[calc(100vh-4rem)] grid-cols-1 lg:grid-cols-[minmax(100px,1fr)_minmax(560px,760px)_minmax(100px,1fr)]">
      <aside className="hidden border-r border-border/60 px-4 py-8 lg:block"><div className="sticky top-8 flex h-[calc(100vh-10rem)] flex-col items-center gap-5"><span className="font-mono text-[9px] uppercase tracking-[0.3em] [writing-mode:vertical-rl] text-muted-foreground">{t.leftChannel}</span><div className="w-full flex-1"><Visualizer label={t.leftChannel} /></div><span className="font-mono text-[9px] text-primary [writing-mode:vertical-rl]">L 0.2 dB</span></div></aside>
      <section className="flex flex-col px-5 py-7 md:px-12 md:py-10"><div className="mb-8 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><span className="flex items-center gap-2"><Headphones className="size-4 text-primary" />{t.studio}</span><span className="flex items-center gap-2"><Gauge className="size-4" />{track.quality}</span></div>
        <div className="flex flex-1 flex-col items-center"><AlbumArtwork track={track} /><div className="mt-7 w-full max-w-[22rem] text-center"><h1 className="truncate font-display text-3xl tracking-tight">{track.title}</h1><p className="mt-2 font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">{track.artist} / {track.album}</p><Badge variant="outline" className="mt-4 font-mono text-[9px] uppercase tracking-widest">{track.fileName ? t.localFile : t.preview}</Badge></div>
          <div className="mt-8 w-full max-w-xl"><Slider value={progress} onValueChange={onProgress} max={100} step={0.1} aria-label={t.progress} /><div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground"><span>{elapsed}</span><span>{track.time}</span></div></div>
          <div className="mt-5 flex items-center gap-3"><Button variant="ghost" size="icon" aria-label={t.shuffle}><Shuffle className="size-4" /></Button><Button variant="ghost" size="icon" aria-label={t.previous} onClick={previous}><SkipBack className="size-5" /></Button><Button size="icon" className="size-14 rounded-full" aria-label={playing ? t.pause : t.play} onClick={() => void setPlayback()}>{playing ? <Pause className="size-6" /> : <Play className="ml-0.5 size-6" />}</Button><Button variant="ghost" size="icon" aria-label={t.next} onClick={next}><SkipForward className="size-5" /></Button><Button variant="ghost" size="icon" aria-label={t.repeat}><Repeat2 className="size-4" /></Button></div>
          <div className="mt-5 flex w-full max-w-xl items-center gap-3"><Volume2 className="size-4 text-muted-foreground" /><Slider value={volume} onValueChange={setVolume} max={100} aria-label={t.volume} /><span className="w-8 text-right font-mono text-[10px] text-muted-foreground">{volume[0]}</span></div>
          <div className="mt-auto flex w-full max-w-xl justify-end pt-6"><Button variant={showQueue ? "secondary" : "ghost"} size="sm" className="min-h-11 gap-2 text-muted-foreground" onClick={() => setShowQueue((value) => !value)}><ListMusic className="size-4" />{t.queue}</Button></div>
          {showQueue && <Card className="mt-3 w-full max-w-xl border-border/70 bg-card/60"><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-xs uppercase tracking-[0.2em]"><ListMusic className="size-4 text-primary" />{t.queue}</CardTitle></CardHeader><CardContent className="grid gap-1">{tracks.map((item, index) => <button key={`${item.title}-${index}`} onClick={() => playTrackAt(index)} className={`flex min-h-11 items-center justify-between border px-3 py-2 text-left transition-colors hover:bg-muted ${index === currentIndex ? "border-primary bg-primary/5" : "border-transparent"}`}><span className="min-w-0 truncate font-mono text-xs">{item.title}<small className="ml-2 text-muted-foreground">{item.artist}</small></span><span className="ml-3 font-mono text-[10px] text-muted-foreground">{item.time}</span></button>)}</CardContent></Card>}
        </div>
      </section>
      <aside className="hidden border-l border-border/60 px-4 py-8 lg:block"><div className="sticky top-8 flex h-[calc(100vh-10rem)] flex-col items-center gap-5"><span className="font-mono text-[9px] uppercase tracking-[0.3em] [writing-mode:vertical-rl] text-muted-foreground">{t.rightChannel}</span><div className="w-full flex-1"><Visualizer mirrored label={t.rightChannel} /></div><div className="flex items-center gap-2 font-mono text-[9px] text-primary [writing-mode:vertical-rl]"><AudioLines className="size-3" />{t.master}</div></div></aside>
    </div>
  </main>
}

function uint8ToBase64(bytes: Uint8Array) { let binary = ""; const chunk = 0x8000; for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk)); return btoa(binary) }
