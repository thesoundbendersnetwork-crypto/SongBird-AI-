"use client";

import { useState, useEffect } from "react";
import MusicPlayer from '@/components/MusicPlayer';
import RetroJukebox from '@/components/RetroJukebox';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import {
  Sparkles,
  Music,
  Database,
  Upload,
  Play,
  Loader2,
  Wand2,
  Home as HomeIcon,
  Folder,
  FileAudio,
  HardDrive,
  RefreshCw,
  Search,
  Globe,
  Download,
  ExternalLink,
  Check,
  Radio,
} from "lucide-react";
import { generateSunoMusic, searchOnlineMusic, importOnlineTrackToDatabase } from "@/lib/suno-api";

export default function CreatePage() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("");
  const [title, setTitle] = useState("");
  const [songCount, setSongCount] = useState(2);
  const [makeInstrumental, setMakeInstrumental] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [enableOnlineSearch, setEnableOnlineSearch] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSongs, setGeneratedSongs] = useState<any[]>([]);
  const [currentTrack, setCurrentTrack] = useState<any>(null);

  // Audio Database State
  const [audioDatabase, setAudioDatabase] = useState<any>(null);
  const [isLoadingDatabase, setIsLoadingDatabase] = useState(false);

  // Online Search State
  const [searchQuery, setSearchQuery] = useState("rock synthwave");
  const [selectedPlatform, setSelectedPlatform] = useState("all");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [importingIds, setImportingIds] = useState<{ [key: string]: boolean }>({});
  const [importedStatus, setImportedStatus] = useState<{ [key: string]: boolean }>({});

  const loadDatabase = async () => {
    setIsLoadingDatabase(true);
    try {
      const res = await fetch('/api/audio-database');
      if (res.ok) {
        const data = await res.json();
        setAudioDatabase(data);
      }
    } catch (e) {
      console.error("Failed to fetch audio database", e);
    } finally {
      setIsLoadingDatabase(false);
    }
  };

  const handleOnlineSearch = async (overrideQuery?: string, overridePlatform?: string) => {
    const q = overrideQuery !== undefined ? overrideQuery : searchQuery;
    const p = overridePlatform !== undefined ? overridePlatform : selectedPlatform;
    if (!q.trim()) return;

    setIsSearchingOnline(true);
    try {
      const data = await searchOnlineMusic(q, p);
      setSearchResults(data.results || []);
    } catch (err) {
      console.error("Search failed:", err);
    } finally {
      setIsSearchingOnline(false);
    }
  };

  const handleImportTrack = async (track: any) => {
    setImportingIds(prev => ({ ...prev, [track.id]: true }));
    try {
      const res = await importOnlineTrackToDatabase({
        title: track.title,
        artist: track.artist,
        genre: track.genre,
        platform: track.platform,
        audioUrl: track.audioUrl,
        artwork: track.artwork,
        bpm: track.bpm,
        key: track.key,
      });

      if (res.success) {
        setImportedStatus(prev => ({ ...prev, [track.id]: true }));
        await loadDatabase(); // Refresh local database
      }
    } catch (e) {
      console.error("Failed to import track:", e);
    } finally {
      setImportingIds(prev => ({ ...prev, [track.id]: false }));
    }
  };

  useEffect(() => {
    loadDatabase();
    handleOnlineSearch("synthwave", "all");
  }, []);

  const handleCreate = async () => {
    if (!prompt && !title) {
      alert("Please enter a prompt or song description!");
      return;
    }

    setIsGenerating(true);

    try {
      // If online search is enabled, search platforms first to fetch audio data
      if (enableOnlineSearch) {
        const queryText = prompt || title || style || "music";
        const searchData = await searchOnlineMusic(queryText, "all");
        if (searchData.results && searchData.results.length > 0) {
          const topResult = searchData.results[0];
          // Automatically import top online match to audio database for reference
          await importOnlineTrackToDatabase({
            title: topResult.title,
            artist: topResult.artist,
            genre: topResult.genre,
            platform: topResult.platform,
            audioUrl: topResult.audioUrl,
            artwork: topResult.artwork,
            bpm: topResult.bpm,
            key: topResult.key,
          });
          await loadDatabase();
        }
      }

      let resp;
      if (customMode) {
        resp = await generateSunoMusic({
          prompt: prompt || "[Verse]\nFloating in the twilight sky...",
          title: title || "Untitled Melody",
          tags: style || "Pop Rock",
          mv: "chirp-v3-0",
        });
      } else {
        resp = await generateSunoMusic({
          gpt_description_prompt: prompt,
          make_instrumental: makeInstrumental,
          mv: "chirp-v3-0",
        });
      }

      const clips = resp.clips || [];
      const newSongs = clips.map((clip: any, idx: number) => ({
        id: clip.id || (Date.now() + idx),
        title: clip.title || title || "Generated Track",
        artist: "Songbird AI",
        style: clip.metadata?.tags || style || "AI Music",
        image: clip.image_url || ("https://picsum.photos/seed/" + (Date.now() + idx) + "/400/400"),
        audioUrl: clip.audio_url || "/audio/synthwave_sunset.wav",
        bpm: clip.metadata?.bpm || 120,
        key: clip.metadata?.key || "C Major",
        label: enableOnlineSearch ? "Online Audio Match" : "Public Audio DB",
      }));

      if (newSongs.length === 0) {
        const fallbackAudio = audioDatabase?.tracks?.[0]?.audioUrl || "/audio/synthwave_sunset.wav";
        newSongs.push({
          id: Date.now(),
          title: title || "Generated Song",
          artist: "Songbird AI",
          style: style || "AI Mix",
          image: "https://picsum.photos/seed/" + Date.now() + "/400/400",
          audioUrl: fallbackAudio,
          bpm: 120,
          key: "C Major",
          label: "Mastered",
        });
      }

      setGeneratedSongs(prev => [...newSongs, ...prev]);

      // Automatically load first generated song into music player
      if (newSongs[0]) {
        handlePlayTrack(newSongs[0]);
      }

    } catch (e) {
      console.error("Song generation error:", e);
      const fallbackAudio = audioDatabase?.tracks?.[0]?.audioUrl || "/audio/synthwave_sunset.wav";
      const fallbackSongs = [
        {
          id: Date.now(),
          title: title || "Songbird Studio Track",
          artist: "Songbird AI",
          style: style || "Pop / Electronic",
          image: "https://picsum.photos/seed/" + Date.now() + "/400/400",
          audioUrl: fallbackAudio,
          bpm: 120,
          key: "C Major",
          label: "Local DB Audio",
        }
      ];
      setGeneratedSongs(prev => [...fallbackSongs, ...prev]);
      handlePlayTrack(fallbackSongs[0]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlayTrack = (track: any) => {
    setCurrentTrack({
      title: track.title,
      artist: track.artist,
      image: track.image || track.artwork,
      audioSrc: track.audioUrl || track.audioSrc || "/audio/synthwave_sunset.wav",
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newTrack = {
      id: "track_user_" + Date.now(),
      filename: files[0].name,
      title: files[0].name.replace(/\.[^/.]+$/, ""),
      artist: "Local User Upload",
      genre: "Custom Audio",
      audioUrl: URL.createObjectURL(files[0]),
      image: "https://picsum.photos/seed/" + files[0].name + "/400/400",
      bpm: 120,
      key: "C Major",
      format: files[0].name.split('.').pop()?.toUpperCase() || "AUDIO",
      size: (files[0].size / (1024 * 1024)).toFixed(1) + " MB",
      tags: ["custom", "uploaded"]
    };

    setAudioDatabase((prev: any) => {
      const updatedTracks = [newTrack, ...(prev?.tracks || [])];
      return { ...prev, tracks: updatedTracks };
    });

    alert(`Added "${files[0].name}" to local audio database!`);
  };

  return (
    <div className="min-h-screen bg-[#0a0420] text-[#f5e6d3] relative overflow-x-hidden pb-24">
      {/* Background glow */}
      <div className="absolute inset-0 opacity-30 pointer-events-none">
        <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-[400px] h-[400px] bg-pink-500/20 rounded-full blur-3xl" />
      </div>

      <div className="grain-overlay" />

      {/* Header */}
      <header className="relative z-10 border-b border-white/10 px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm">
            S
          </div>
          <span className="text-lg font-bold text-[#f5e6d3]">Songbird AI Studio</span>
        </Link>
        <div className="flex items-center gap-4">
          <RetroJukebox />
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2">
              <HomeIcon className="w-4 h-4" /> Home
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Creation Interface */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 pt-8">
        <div className="grid md:grid-cols-12 gap-8">
          
          {/* Controls Column */}
          <div className="md:col-span-5 space-y-6">
            <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2 font-bold text-[#f5e6d3]">
                  <Wand2 className="w-5 h-5 text-purple-400" />
                  <span>Music Generator</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-white/50">Custom</span>
                  <input
                    type="checkbox"
                    checked={customMode}
                    onChange={(e) => setCustomMode(e.target.checked)}
                    className="accent-purple-500 rounded cursor-pointer"
                  />
                </div>
              </div>

              {!customMode ? (
                <div className="space-y-3">
                  <label className="text-xs text-[#f5e6d3]/70 font-semibold uppercase tracking-wider block">
                    Song Description
                  </label>
                  <textarea
                    rows={4}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g. An upbeat synth-pop track about driving along the coast at sunset with energetic male vocals..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm text-[#f5e6d3] placeholder:text-[#f5e6d3]/30 focus:outline-none focus:border-purple-500"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="inst"
                      checked={makeInstrumental}
                      onChange={(e) => setMakeInstrumental(e.target.checked)}
                      className="accent-purple-500 cursor-pointer"
                    />
                    <label htmlFor="inst" className="text-xs text-[#f5e6d3]/70 cursor-pointer">
                      Instrumental Only
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs text-[#f5e6d3]/70 font-semibold uppercase tracking-wider block mb-1">
                      Lyrics / Verse Prompt
                    </label>
                    <textarea
                      rows={4}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="[Verse 1]&#10;In the night we find our light...&#10;[Chorus]&#10;Shining bright..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm text-[#f5e6d3] placeholder:text-[#f5e6d3]/30 focus:outline-none focus:border-purple-500 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-[#f5e6d3]/70 font-semibold uppercase tracking-wider block mb-1">
                      Style of Music
                    </label>
                    <Input
                      type="text"
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      placeholder="e.g. Synthwave, 120 BPM, Melodic"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-[#f5e6d3]/70 font-semibold uppercase tracking-wider block mb-1">
                      Song Title
                    </label>
                    <Input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Midnight Horizon"
                    />
                  </div>
                </div>
              )}

              {/* Online Search Reference Integration Toggle */}
              <div className="p-3 bg-purple-950/40 border border-purple-500/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-purple-300">
                    <Globe className="w-4 h-4 text-cyan-400" />
                    <span>Search Online Platforms for Audio Data</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableOnlineSearch}
                    onChange={(e) => setEnableOnlineSearch(e.target.checked)}
                    className="accent-purple-500 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-[#f5e6d3]/60 leading-tight">
                  Automatically queries YouTube, SoundCloud, Spotify, Apple Music & iTunes for matching reference audio data to populate the audio database for generated songs.
                </p>
              </div>

              {/* Number of Variations */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#f5e6d3]/70">Variations:</span>
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={songCount}
                  onChange={(e) => setSongCount(Math.max(1, Math.min(5, parseInt(e.target.value) || 1)))}
                  className="w-16 bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-center text-[#f5e6d3]"
                />
              </div>

              <Button
                onClick={handleCreate}
                disabled={isGenerating}
                className="w-full h-12 bg-gradient-to-r from-pink-500 via-purple-600 to-cyan-500 text-white font-bold rounded-xl shadow-lg hover:opacity-90 transition-opacity"
              >
                {isGenerating ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" /> Generating & Fetching...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5" /> Generate Song
                  </span>
                )}
              </Button>
            </div>
          </div>

          {/* Right Column: Tabs for Generated Terminal, Public Audio Database & Online Search Hub */}
          <div className="md:col-span-7">
            <Tabs defaultValue="terminal" className="w-full">
              <TabsList className="bg-white/5 border border-white/10 p-1 rounded-xl mb-4 w-full grid grid-cols-3">
                <TabsTrigger value="terminal" className="gap-1.5 text-xs font-semibold px-2">
                  <Music className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="truncate">Generated</span>
                  {generatedSongs.length > 0 && (
                    <Badge className="bg-cyan-500/20 text-cyan-300 text-[10px] ml-1 px-1 py-0">
                      {generatedSongs.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="database" className="gap-1.5 text-xs font-semibold px-2">
                  <Database className="w-3.5 h-3.5 text-pink-400" />
                  <span className="truncate">Audio Database</span>
                  {audioDatabase?.tracks?.length > 0 && (
                    <Badge className="bg-pink-500/20 text-pink-300 text-[10px] ml-1 px-1 py-0">
                      {audioDatabase.tracks.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="online" className="gap-1.5 text-xs font-semibold px-2">
                  <Globe className="w-3.5 h-3.5 text-purple-400" />
                  <span className="truncate">Online Search</span>
                </TabsTrigger>
              </TabsList>

              {/* Terminal Tab */}
              <TabsContent value="terminal">
                <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
                  <div className="bg-white/5 px-6 py-4 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-[#f5e6d3]">
                      <Music className="w-5 h-5 text-cyan-400" />
                      <span>Generated Songs</span>
                    </div>
                    <Badge className="bg-green-500/20 text-green-400 border-none">
                      {generatedSongs.length} Tracks Ready
                    </Badge>
                  </div>

                  <div className="p-6">
                    {generatedSongs.length === 0 ? (
                      <div className="text-center py-16 text-[#f5e6d3]/40 space-y-3">
                        <Music className="w-12 h-12 mx-auto opacity-30" />
                        <p className="text-sm">No songs generated yet.</p>
                        <p className="text-xs max-w-xs mx-auto">Fill in a prompt or song description on the left and click &quot;Generate Song&quot; to create tracks using the audio database!</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {generatedSongs.map((song) => (
                          <div
                            key={song.id}
                            className="p-4 bg-black/40 border border-white/10 rounded-xl flex items-center justify-between gap-4 hover:border-purple-500/40 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={song.image}
                                alt={song.title}
                                className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                              />
                              <div className="min-w-0">
                                <h4 className="font-bold text-[#f5e6d3] text-sm truncate">{song.title}</h4>
                                <p className="text-xs text-[#f5e6d3]/50 truncate">{song.style} • {song.bpm} BPM • {song.key}</p>
                                <span className="inline-block text-[10px] text-green-400 font-mono mt-0.5">
                                  Source: {song.audioUrl}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                onClick={() => handlePlayTrack(song)}
                                size="icon"
                                className="w-10 h-10 rounded-full bg-purple-500/20 hover:bg-purple-500 text-purple-300 hover:text-white border border-purple-500/30"
                              >
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* Public Audio Database Tab */}
              <TabsContent value="database">
                <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
                  <div className="bg-white/5 px-6 py-4 border-b border-white/10 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 font-bold text-[#f5e6d3]">
                        <HardDrive className="w-5 h-5 text-pink-400" />
                        <span>Public Audio Folder & Database</span>
                      </div>
                      <p className="text-xs text-[#f5e6d3]/50 mt-0.5 font-mono">
                        Folder: /public/audio | DB: /public/audio-database.json
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button onClick={loadDatabase} variant="ghost" size="icon" className="w-8 h-8 text-white/70">
                        <RefreshCw className={`w-4 h-4 ${isLoadingDatabase ? 'animate-spin' : ''}`} />
                      </Button>
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="audio/wav,audio/mp3,audio/ogg"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                        <Button size="sm" className="bg-pink-500/20 text-pink-300 hover:bg-pink-500/30 border border-pink-500/30 gap-1.5">
                          <Upload className="w-3.5 h-3.5" /> Load WAV/MP3
                        </Button>
                      </label>
                    </div>
                  </div>

                  <div className="p-6">
                    {!audioDatabase?.tracks || audioDatabase.tracks.length === 0 ? (
                      <div className="text-center py-12 text-[#f5e6d3]/40 space-y-2">
                        <Folder className="w-10 h-10 mx-auto opacity-30" />
                        <p className="text-sm">No audio files found in /public/audio.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {audioDatabase.tracks.map((track: any) => (
                          <div
                            key={track.id}
                            className="p-3 bg-black/40 border border-white/10 rounded-xl flex items-center justify-between gap-4 hover:border-pink-500/40 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 shrink-0">
                                <FileAudio className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-semibold text-[#f5e6d3] text-sm truncate">{track.title}</h4>
                                <div className="flex items-center gap-2 text-xs text-[#f5e6d3]/50">
                                  <span className="font-mono text-[10px] text-pink-300">{track.filename}</span>
                                  <span>•</span>
                                  <span>{track.genre}</span>
                                  <span>•</span>
                                  <span>{track.size}</span>
                                </div>
                              </div>
                            </div>

                            <Button
                              onClick={() => handlePlayTrack({
                                title: track.title,
                                artist: track.artist,
                                image: track.image,
                                audioUrl: track.audioUrl
                              })}
                              size="sm"
                              variant="outline"
                              className="border-pink-500/30 text-pink-300 hover:bg-pink-500/20 gap-1.5 text-xs shrink-0"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" /> Play Audio
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* Online Search Hub Tab */}
              <TabsContent value="online">
                <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
                  <div className="bg-white/5 px-6 py-4 border-b border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-bold text-[#f5e6d3]">
                        <Globe className="w-5 h-5 text-purple-400" />
                        <span>Online Audio Platform Search</span>
                      </div>
                      <Badge className="bg-purple-500/20 text-purple-300 border-none">
                        YouTube • SoundCloud • Spotify • Apple Music
                      </Badge>
                    </div>

                    {/* Search Bar & Platform Selector */}
                    <div className="flex flex-col sm:flex-row items-center gap-2">
                      <div className="relative flex-1 w-full">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                        <Input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleOnlineSearch()}
                          placeholder="Search YouTube, SoundCloud, Spotify, Apple Music..."
                          className="pl-9 bg-black/50 border-white/10 text-xs"
                        />
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <select
                          value={selectedPlatform}
                          onChange={(e) => {
                            setSelectedPlatform(e.target.value);
                            handleOnlineSearch(searchQuery, e.target.value);
                          }}
                          className="bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-xs text-[#f5e6d3] focus:outline-none focus:border-purple-500"
                        >
                          <option value="all">All Platforms</option>
                          <option value="youtube">YouTube.com</option>
                          <option value="soundcloud">SoundCloud.com</option>
                          <option value="spotify">Spotify.com</option>
                          <option value="applemusic">Apple Music / iTunes</option>
                        </select>

                        <Button
                          onClick={() => handleOnlineSearch()}
                          disabled={isSearchingOnline}
                          size="sm"
                          className="bg-purple-600 hover:bg-purple-500 text-white gap-1.5 shrink-0"
                        >
                          {isSearchingOnline ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                          <span>Search</span>
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Search Results Display */}
                  <div className="p-6">
                    {isSearchingOnline ? (
                      <div className="text-center py-12 text-[#f5e6d3]/50 space-y-2">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-purple-400" />
                        <p className="text-xs font-mono">Searching YouTube, SoundCloud, Spotify, Apple Music & iTunes...</p>
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div className="text-center py-12 text-[#f5e6d3]/40 space-y-2">
                        <Radio className="w-10 h-10 mx-auto opacity-30" />
                        <p className="text-sm">No online tracks found.</p>
                        <p className="text-xs text-white/40">Try searching for genres like &quot;rock&quot;, &quot;synthwave&quot;, &quot;pop&quot;, or &quot;jazz&quot;</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {searchResults.map((result) => {
                          const isImporting = importingIds[result.id];
                          const isImported = importedStatus[result.id];

                          return (
                            <div
                              key={result.id}
                              className="p-3 bg-black/40 border border-white/10 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-purple-500/40 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={result.artwork}
                                  alt={result.title}
                                  className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h4 className="font-semibold text-[#f5e6d3] text-sm truncate">{result.title}</h4>
                                    <Badge className="text-[9px] px-1.5 py-0 border-none bg-purple-500/20 text-purple-300 shrink-0">
                                      {result.platform}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-[#f5e6d3]/60 truncate">
                                    {result.artist} • {result.genre} • {result.duration}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <Button
                                  onClick={() => handlePlayTrack({
                                    title: result.title,
                                    artist: result.artist,
                                    image: result.artwork,
                                    audioUrl: result.audioUrl
                                  })}
                                  size="sm"
                                  variant="ghost"
                                  className="text-cyan-300 hover:text-white hover:bg-cyan-500/20 gap-1 text-xs"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" /> Preview
                                </Button>

                                <a
                                  href={result.externalUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-2 text-white/40 hover:text-white transition-colors"
                                  title={`Open on ${result.platform}`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>

                                <Button
                                  onClick={() => handleImportTrack(result)}
                                  disabled={isImporting || isImported}
                                  size="sm"
                                  className={`text-xs gap-1.5 font-medium ${
                                    isImported 
                                      ? "bg-green-600/30 text-green-300 border border-green-500/40"
                                      : "bg-pink-600/20 text-pink-300 border border-pink-500/30 hover:bg-pink-600/30"
                                  }`}
                                >
                                  {isImporting ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : isImported ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Download className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isImported ? "In DB" : "Import to DB"}</span>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>

        </div>
      </main>

      {/* Fixed Music Player Footer */}
      <MusicPlayer track={currentTrack} />
    </div>
  );
}
