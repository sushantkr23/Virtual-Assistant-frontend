import React, { useContext, useEffect, useRef, useState } from "react";
import { userDataContext } from "../context/userContext";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FaMicrophone,
  FaMicrophoneSlash,
  FaPaperPlane,
  FaYoutube,
  FaGoogle,
  FaWhatsapp,
  FaSpotify,
  FaGithub,
  FaInstagram,
  FaFacebook,
  FaCloudSun,
  FaCalculator,
  FaHistory,
  FaCog,
  FaSignOutAlt,
  FaExternalLinkAlt,
  FaVolumeUp,
  FaVolumeMute,
  FaTimes,
  FaMapMarkerAlt,
  FaNewspaper,
  FaLightbulb,
  FaLaughBeam,
  FaCompass
} from "react-icons/fa";
import { RiRobot2Line, RiSparklingLine } from "react-icons/ri";

function Home() {
  const { userData, serverUrl, setUserData, getGeminiResponse } =
    useContext(userDataContext);
  const navigate = useNavigate();

  // Assistant & Recognition states
  const [status, setStatus] = useState("idle"); // idle, listening, processing, speaking
  const [transcript, setTranscript] = useState("");
  const [lastResponse, setLastResponse] = useState(
    `Hello ${userData?.name || "there"}! I am ${userData?.assistantName || "your assistant"}. How can I assist you today?`
  );
  const [textInput, setTextInput] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [wakeWordMode, setWakeWordMode] = useState(false);
  const [recognitionLang, setRecognitionLang] = useState("en-IN");

  // Voice synthesis settings
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [voiceRate, setVoiceRate] = useState(1);
  const [voicePitch, setVoicePitch] = useState(1);

  // UI Drawers & Modals
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCalcModal, setShowCalcModal] = useState(false);
  const [history, setHistory] = useState([]);
  const [activeAction, setActiveAction] = useState(null);

  // Calculator internal state
  const [calcInput, setCalcInput] = useState("");

  // Refs for audio & speech recognition
  const recognitionRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const audioCtxRef = useRef(null);

  // Play subtle futuristic beeps
  const playSound = (type = "chime") => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (type === "listen") {
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(1100, now + 0.15);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else {
        osc.frequency.setValueAtTime(900, now);
        osc.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch (e) {
      // AudioContext might be blocked until user gesture
    }
  };

  // Populate Speech Synthesis Voices
  useEffect(() => {
    const updateVoices = () => {
      if (!("speechSynthesis" in window)) return;
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      if (available.length > 0 && !selectedVoice) {
        // Prefer natural / high quality voice
        const preferred =
          available.find(
            (v) =>
              (v.name.includes("Natural") ||
                v.name.includes("Google") ||
                v.name.includes("Zira") ||
                v.name.includes("David") ||
                v.name.includes("Heera")) &&
              (v.lang.startsWith("en") || v.lang.startsWith("hi"))
          ) || available[0];
        setSelectedVoice(preferred.name);
      }
    };

    updateVoices();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  // Text-to-speech speak function
  const speak = (text) => {
    if (isMuted || !("speechSynthesis" in window) || !text) return;

    window.speechSynthesis.cancel(); // Stop any pending speech
    const utterance = new SpeechSynthesisUtterance(text);

    if (selectedVoice) {
      const voiceObj = voices.find((v) => v.name === selectedVoice);
      if (voiceObj) utterance.voice = voiceObj;
    }
    utterance.rate = voiceRate;
    utterance.pitch = voicePitch;

    utterance.onstart = () => {
      isSpeakingRef.current = true;
      setStatus("speaking");
    };

    utterance.onend = () => {
      isSpeakingRef.current = false;
      setStatus("idle");
    };

    utterance.onerror = () => {
      isSpeakingRef.current = false;
      setStatus("idle");
    };

    window.speechSynthesis.speak(utterance);
  };

  // Handle Command Routing and Browser Restriction Bypass
  const handleCommand = (data, rawUserSpoken = "") => {
    const { type, userInput, response } = data;
    const cleanQuery = typeof userInput === "string" ? userInput : String(rawUserSpoken || "");

    setLastResponse(response);
    speak(response);

    let targetUrl = null;
    let actionTitle = "";
    let actionIcon = "google";

    switch (type) {
      case "youtube-search":
      case "youtube-play":
        targetUrl = cleanQuery
          ? `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`
          : "https://www.youtube.com";
        actionTitle = cleanQuery ? `Playing/Searching on YouTube: "${cleanQuery}"` : "Opening YouTube";
        actionIcon = "youtube";
        break;

      case "youtube-open":
        targetUrl = "https://www.youtube.com";
        actionTitle = "Opening YouTube Home";
        actionIcon = "youtube";
        break;

      case "google-search":
        targetUrl = cleanQuery
          ? `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`
          : "https://www.google.com";
        actionTitle = `Searching Google: "${cleanQuery}"`;
        actionIcon = "google";
        break;

      case "google-open":
        targetUrl = "https://www.google.com";
        actionTitle = "Opening Google";
        actionIcon = "google";
        break;

      case "weather-show":
        targetUrl = `https://www.google.com/search?q=${encodeURIComponent(
          (cleanQuery && cleanQuery !== "current location" ? cleanQuery : "") + " weather"
        )}`;
        actionTitle = `Checking Weather for: ${cleanQuery || "current location"}`;
        actionIcon = "weather";
        break;

      case "calculator-open":
        setShowCalcModal(true);
        actionTitle = "Calculator Opened";
        actionIcon = "calculator";
        break;

      case "whatsapp-open":
        targetUrl = "https://web.whatsapp.com";
        actionTitle = "Opening WhatsApp Web";
        actionIcon = "whatsapp";
        break;

      case "instagram-open":
        targetUrl = "https://www.instagram.com";
        actionTitle = "Opening Instagram";
        actionIcon = "instagram";
        break;

      case "facebook-open":
        targetUrl = "https://www.facebook.com";
        actionTitle = "Opening Facebook";
        actionIcon = "facebook";
        break;

      case "github-open":
        targetUrl = cleanQuery
          ? `https://github.com/search?q=${encodeURIComponent(cleanQuery)}`
          : "https://github.com";
        actionTitle = cleanQuery ? `Searching GitHub for "${cleanQuery}"` : "Opening GitHub";
        actionIcon = "github";
        break;

      case "spotify-open":
        targetUrl = cleanQuery
          ? `https://open.spotify.com/search/${encodeURIComponent(cleanQuery)}`
          : "https://open.spotify.com";
        actionTitle = cleanQuery ? `Searching Spotify: "${cleanQuery}"` : "Opening Spotify";
        actionIcon = "spotify";
        break;

      case "chatgpt-open":
        targetUrl = "https://chatgpt.com";
        actionTitle = "Opening ChatGPT";
        actionIcon = "chatgpt";
        break;

      case "maps-open":
        targetUrl = `https://www.google.com/maps/search/${encodeURIComponent(cleanQuery || "nearby")}`;
        actionTitle = `Searching Google Maps: "${cleanQuery || "nearby"}"`;
        actionIcon = "maps";
        break;

      case "news-open":
        targetUrl = "https://news.google.com";
        actionTitle = "Opening Google News";
        actionIcon = "news";
        break;

      default:
        // General conversational question or time/date
        break;
    }

    // Try opening target URL and check if browser popup blocker blocked it
    let isBlocked = false;
    if (targetUrl) {
      try {
        const opened = window.open(targetUrl, "_blank");
        if (!opened || opened.closed || typeof opened.closed === "undefined") {
          isBlocked = true;
        }
      } catch (err) {
        isBlocked = true;
      }

      setActiveAction({
        type,
        title: actionTitle,
        url: targetUrl,
        icon: actionIcon,
        query: cleanQuery,
        isBlocked
      });
    } else {
      setActiveAction(null);
    }

    // Append to conversation history
    setHistory((prev) => [
      {
        id: Date.now(),
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        query: rawUserSpoken || cleanQuery || type,
        response,
        type,
        url: targetUrl
      },
      ...prev
    ]);
  };

  // Submit a query (via voice or text)
  const processQuery = async (queryText) => {
    if (!queryText || !queryText.trim()) return;
    setStatus("processing");
    playSound("done");

    try {
      const data = await getGeminiResponse(queryText);
      if (data) {
        handleCommand(data, queryText);
      } else {
        setStatus("idle");
      }
    } catch (err) {
      console.error("Query execution error:", err);
      setStatus("idle");
    }
  };

  // Setup Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("SpeechRecognition not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = recognitionLang;
    recognitionRef.current = recognition;

    recognition.onresult = async (e) => {
      // If assistant is speaking right now, ignore audio to avoid feedback loop
      if (isSpeakingRef.current) return;

      const current = e.results[e.results.length - 1][0].transcript.trim();
      setTranscript(current);

      const assistantName = (userData?.assistantName || "assistant").toLowerCase();
      const spokenLower = current.toLowerCase();

      // Check if Wake-Word mode is ON
      if (wakeWordMode) {
        if (spokenLower.includes(assistantName)) {
          // Trigger word matched
          await processQuery(current);
        }
      } else {
        // Direct mic listening mode
        await processQuery(current);
        // After one direct voice query, stop active recording
        try {
          recognition.stop();
          setStatus("processing");
        } catch (e) {}
      }
    };

    recognition.onerror = (e) => {
      console.log("Recognition error:", e.error);
      if (e.error !== "no-speech") {
        if (!wakeWordMode) {
          setStatus("idle");
        }
      }
    };

    recognition.onend = () => {
      // If in continuous wake word mode, auto restart
      if (wakeWordMode && !isSpeakingRef.current) {
        try {
          recognition.start();
        } catch (e) {}
      } else if (!isSpeakingRef.current && status === "listening") {
        setStatus("idle");
      }
    };

    if (wakeWordMode) {
      try {
        recognition.start();
        setStatus("listening");
      } catch (e) {}
    }

    return () => {
      try {
        recognition.stop();
      } catch (e) {}
    };
  }, [wakeWordMode, recognitionLang, userData?.assistantName]);

  // Toggle Manual Mic Button
  const toggleListening = () => {
    const rec = recognitionRef.current;
    if (!rec) {
      alert("Voice recognition is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    if (status === "listening") {
      try {
        rec.stop();
      } catch (e) {}
      setStatus("idle");
    } else {
      playSound("listen");
      try {
        rec.start();
        setStatus("listening");
      } catch (e) {
        // If already started
        setStatus("listening");
      }
    }
  };

  // Text input submission
  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const query = textInput.trim();
    setTextInput("");
    setTranscript(query);
    processQuery(query);
  };

  // Logout Handler
  const handleLogOut = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/logout`, { withCredentials: true });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setUserData(null);
      navigate("/signin");
    }
  };

  // Quick Action Pills
  const quickActions = [
    { label: "🎵 Play Lofi Beats", query: "Play lofi songs on YouTube" },
    { label: "📺 Open YouTube", query: "Open YouTube" },
    { label: "🌤️ Today's Weather", query: "Show today's weather" },
    { label: "⏰ Current Time", query: "What is the current time?" },
    { label: "💡 Daily Quote", query: "Tell me a motivational quote" },
    { label: "😂 Tell a Joke", query: "Tell me a funny joke" },
    { label: "🔍 Search Tech News", query: "Search latest AI technology news on Google" }
  ];

  return (
    <div className="w-full min-h-screen bg-slate-950 text-white flex flex-col justify-between relative overflow-hidden select-none font-sans">
      {/* Background futuristic animated gradient aura */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(30,58,138,0.35),rgba(2,6,23,0.95))] pointer-events-none" />
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* TOP NAVBAR */}
      <header className="w-full z-20 px-6 py-4 flex items-center justify-between backdrop-blur-md bg-slate-950/40 border-b border-slate-800/60">
        {/* Left: Assistant info & live status indicator */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <img
              src={userData?.assistantImage}
              alt="Assistant"
              className="w-10 h-10 rounded-full object-cover border border-cyan-400/50 shadow-md shadow-cyan-500/20"
            />
            <span
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-slate-950 ${
                status === "listening"
                  ? "bg-emerald-400 animate-ping"
                  : status === "processing"
                  ? "bg-amber-400 animate-pulse"
                  : status === "speaking"
                  ? "bg-purple-400 animate-bounce"
                  : "bg-cyan-500"
              }`}
            />
          </div>
          <div>
            <h1 className="font-bold text-base tracking-wide flex items-center gap-2">
              {userData?.assistantName || "AI Assistant"}
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/30">
                PRO 2.0
              </span>
            </h1>
            <p className="text-xs text-slate-400 capitalize flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  status === "listening"
                    ? "bg-emerald-400"
                    : status === "processing"
                    ? "bg-amber-400"
                    : status === "speaking"
                    ? "bg-purple-400"
                    : "bg-cyan-400"
                }`}
              />
              {status === "listening"
                ? "Listening to voice..."
                : status === "processing"
                ? "Processing command..."
                : status === "speaking"
                ? "Speaking..."
                : "Online & Ready"}
            </p>
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mute / Unmute */}
          <button
            onClick={() => {
              setIsMuted(!isMuted);
              if (!isMuted) window.speechSynthesis?.cancel();
            }}
            title={isMuted ? "Unmute Voice" : "Mute Voice"}
            className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/50 transition cursor-pointer"
          >
            {isMuted ? <FaVolumeMute className="text-red-400 text-base" /> : <FaVolumeUp className="text-cyan-400 text-base" />}
          </button>

          {/* History drawer button */}
          <button
            onClick={() => setShowHistory(true)}
            title="Chat History"
            className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/50 transition cursor-pointer relative"
          >
            <FaHistory className="text-base" />
            {history.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-500 text-black text-[10px] font-bold rounded-full flex items-center justify-center">
                {history.length}
              </span>
            )}
          </button>

          {/* Settings modal toggle */}
          <button
            onClick={() => setShowSettings(true)}
            title="Assistant Settings"
            className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/50 transition cursor-pointer"
          >
            <FaCog className="text-base" />
          </button>

          {/* Customize Assistant */}
          <button
            onClick={() => navigate("/customize")}
            className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold shadow-md shadow-cyan-900/30 transition cursor-pointer"
          >
            <RiSparklingLine />
            Customize
          </button>

          {/* Logout */}
          <button
            onClick={handleLogOut}
            title="Sign Out"
            className="p-2.5 rounded-xl bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 transition cursor-pointer"
          >
            <FaSignOutAlt className="text-base" />
          </button>
        </div>
      </header>

      {/* CENTER STAGE: HOLOGRAPHIC ASSISTANT AVATAR & VISUALIZER */}
      <main className="w-full flex-1 flex flex-col items-center justify-center px-4 py-4 z-10 max-w-4xl mx-auto">
        {/* Holographic Glowing Avatar Ring */}
        <div className="relative flex items-center justify-center my-3">
          {/* Outer dashed spinning ring */}
          <div
            className={`absolute w-72 h-72 sm:w-84 sm:h-84 rounded-full border-2 border-dashed transition-all duration-700 pointer-events-none ${
              status === "listening"
                ? "border-cyan-400 animate-spin-slow opacity-90 scale-105"
                : status === "processing"
                ? "border-amber-400 animate-spin opacity-80 scale-110"
                : status === "speaking"
                ? "border-purple-400 animate-spin-reverse opacity-90"
                : "border-cyan-500/30 opacity-40 animate-spin-slow"
            }`}
          />

          {/* Secondary glowing pulse ring */}
          <div
            className={`absolute w-64 h-64 sm:w-76 sm:h-76 rounded-full transition-all duration-500 pointer-events-none ${
              status === "listening"
                ? "border-2 border-cyan-400/80 animate-ping opacity-30"
                : status === "speaking"
                ? "border-2 border-purple-400/80 animate-pulse opacity-40"
                : "border border-blue-500/20"
            }`}
          />

          {/* Main Avatar Center Card */}
          <div
            className={`relative w-48 h-64 sm:w-56 sm:h-72 rounded-3xl overflow-hidden shadow-2xl transition-all duration-500 flex items-center justify-center bg-slate-900 border-2 ${
              status === "listening"
                ? "border-cyan-400 shadow-[0_0_50px_rgba(34,211,238,0.5)] scale-105"
                : status === "processing"
                ? "border-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.5)]"
                : status === "speaking"
                ? "border-purple-400 shadow-[0_0_50px_rgba(192,132,252,0.5)] scale-102"
                : "border-slate-700 shadow-[0_0_30px_rgba(30,58,138,0.3)] animate-pulse-glow"
            }`}
          >
            <img
              src={userData?.assistantImage}
              alt={userData?.assistantName}
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
            />

            {/* Status Overlay Ribbon on Avatar bottom */}
            <div className="absolute inset-x-0 bottom-0 py-2 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent flex flex-col items-center">
              <span className="text-xs font-semibold tracking-wider text-cyan-200">
                {userData?.assistantName}
              </span>
              {/* Sound bars wave when speaking or listening */}
              {(status === "speaking" || status === "listening") && (
                <div className="flex items-center gap-1 mt-1">
                  <span className={`w-1 sound-bar rounded-full ${status === "listening" ? "bg-cyan-400" : "bg-purple-400"}`} />
                  <span className={`w-1 sound-bar rounded-full ${status === "listening" ? "bg-cyan-400" : "bg-purple-400"}`} />
                  <span className={`w-1 sound-bar rounded-full ${status === "listening" ? "bg-cyan-400" : "bg-purple-400"}`} />
                  <span className={`w-1 sound-bar rounded-full ${status === "listening" ? "bg-cyan-400" : "bg-purple-400"}`} />
                  <span className={`w-1 sound-bar rounded-full ${status === "listening" ? "bg-cyan-400" : "bg-purple-400"}`} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RECOGNITION LIVE TRANSCRIPT & ASSISTANT SPEECH DISPLAY */}
        <div className="w-full max-w-xl flex flex-col items-center gap-2 text-center mt-2 mb-2">
          {/* Transcript Caption */}
          {transcript && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/70 border border-slate-700/60 text-xs text-slate-300 backdrop-blur-sm animate-fade-in">
              <span className="text-cyan-400 font-semibold">Heard:</span>
              <span className="italic">"{transcript}"</span>
            </div>
          )}

          {/* Assistant Voice Response Box */}
          <div className="w-full px-5 py-3 rounded-2xl bg-slate-900/70 backdrop-blur-md border border-slate-800 text-sm sm:text-base text-slate-200 shadow-lg min-h-[50px] flex items-center justify-center">
            <p className="leading-relaxed font-medium text-slate-100">{lastResponse}</p>
          </div>

          {/* ACTIVE ACTION CARD & POPUP BLOCKER HANDLER */}
          {activeAction && activeAction.url && (
            <div className="w-full mt-2 p-3.5 rounded-2xl bg-gradient-to-r from-blue-950/70 to-slate-900/90 border border-cyan-500/40 backdrop-blur-md shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-3 text-left">
                <div className="p-2.5 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-400 text-xl">
                  {activeAction.icon === "youtube" && <FaYoutube className="text-red-500" />}
                  {activeAction.icon === "google" && <FaGoogle className="text-blue-400" />}
                  {activeAction.icon === "whatsapp" && <FaWhatsapp className="text-emerald-400" />}
                  {activeAction.icon === "spotify" && <FaSpotify className="text-green-500" />}
                  {activeAction.icon === "github" && <FaGithub className="text-slate-200" />}
                  {activeAction.icon === "instagram" && <FaInstagram className="text-pink-400" />}
                  {activeAction.icon === "facebook" && <FaFacebook className="text-blue-500" />}
                  {activeAction.icon === "weather" && <FaCloudSun className="text-amber-400" />}
                  {activeAction.icon === "maps" && <FaMapMarkerAlt className="text-red-400" />}
                  {activeAction.icon === "news" && <FaNewspaper className="text-blue-300" />}
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-white">{activeAction.title}</h4>
                  {activeAction.isBlocked ? (
                    <p className="text-xs text-amber-300 font-medium mt-0.5">
                      ⚠️ Browser blocked automatic new tab. Click button to open:
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400">Target opened in new tab. Click below to revisit.</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={activeAction.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-md shadow-cyan-500/30 transition cursor-pointer whitespace-nowrap"
                >
                  <FaExternalLinkAlt />
                  Open Now
                </a>
                <button
                  onClick={() => setActiveAction(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* QUICK SUGGESTION CHIPS */}
        <div className="w-full max-w-2xl flex items-center justify-center flex-wrap gap-2 mt-1">
          {quickActions.map((item, idx) => (
            <button
              key={idx}
              onClick={() => {
                setTranscript(item.query);
                processQuery(item.query);
              }}
              className="px-3 py-1.5 rounded-full bg-slate-900/60 hover:bg-slate-800 border border-slate-700/50 text-xs text-slate-300 hover:text-cyan-300 transition cursor-pointer backdrop-blur-sm"
            >
              {item.label}
            </button>
          ))}
        </div>
      </main>

      {/* BOTTOM CONTROL DOCK: MIC + TEXT INPUT BAR */}
      <footer className="w-full z-20 px-4 py-4 bg-slate-950/80 backdrop-blur-md border-t border-slate-800/60 flex flex-col items-center gap-3">
        <div className="w-full max-w-2xl flex items-center gap-2">
          {/* MAIN GLOWING MIC BUTTON */}
          <button
            onClick={toggleListening}
            title={status === "listening" ? "Stop Listening" : "Start Voice Command"}
            className={`relative p-4 rounded-2xl font-bold text-lg flex items-center justify-center transition-all duration-300 cursor-pointer shadow-lg ${
              status === "listening"
                ? "bg-red-500 text-white shadow-red-500/50 scale-105 animate-pulse"
                : "bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-slate-950 shadow-cyan-500/30"
            }`}
          >
            {status === "listening" ? (
              <FaMicrophoneSlash className="text-xl text-white" />
            ) : (
              <FaMicrophone className="text-xl text-slate-950" />
            )}
          </button>

          {/* TEXT INPUT FIELD (DUAL INPUT MODE) */}
          <form
            onSubmit={handleTextSubmit}
            className="flex-1 flex items-center bg-slate-900/90 border border-slate-700 rounded-2xl px-4 py-2.5 focus-within:border-cyan-400 transition shadow-inner"
          >
            <input
              type="text"
              placeholder={`Ask ${userData?.assistantName || "Assistant"} anything, or say "Open YouTube"...`}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 outline-none"
            />
            <button
              type="submit"
              disabled={!textInput.trim() || status === "processing"}
              className={`p-2 rounded-xl transition ${
                textInput.trim()
                  ? "bg-cyan-500 text-slate-950 cursor-pointer hover:bg-cyan-400"
                  : "text-slate-600 cursor-not-allowed"
              }`}
            >
              <FaPaperPlane className="text-sm" />
            </button>
          </form>

          {/* WAKE-WORD MODE TOGGLE */}
          <button
            onClick={() => setWakeWordMode(!wakeWordMode)}
            title={wakeWordMode ? "Wake Word Listening Active" : "Click to Enable Wake Word Mode"}
            className={`hidden sm:flex items-center gap-1.5 px-3 py-3 rounded-2xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
              wakeWordMode
                ? "bg-emerald-950/60 border-emerald-500/60 text-emerald-300 shadow-sm shadow-emerald-500/20"
                : "bg-slate-900/80 border-slate-700/60 text-slate-400 hover:text-slate-200"
            }`}
          >
            <RiRobot2Line />
            {wakeWordMode ? "Wake Word: ON" : "Wake Word: OFF"}
          </button>
        </div>

        {/* Bottom Hint */}
        <p className="text-[11px] text-slate-400 text-center">
          Speak in Hindi, English or Hinglish • Try: "Open YouTube and search Arijit Singh" or "Aaj ka mausam kaisa hai"
        </p>
      </footer>

      {/* CONVERSATION HISTORY DRAWER */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md h-full bg-slate-900 border-l border-slate-800 p-6 flex flex-col justify-between shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <FaHistory className="text-cyan-400" />
                <h3 className="font-bold text-lg">Conversation History</h3>
              </div>
              <button
                onClick={() => setShowHistory(false)}
                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {history.length === 0 ? (
                <div className="text-center text-slate-500 py-16 text-sm">
                  No conversation history yet. Try speaking or typing a command!
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-cyan-400 uppercase tracking-wider">
                        {item.type}
                      </span>
                      <span>{item.time}</span>
                    </div>
                    <p className="text-xs text-slate-200">
                      <span className="font-semibold text-slate-400">You: </span>
                      {item.query}
                    </p>
                    <p className="text-xs text-cyan-200/90">
                      <span className="font-semibold text-slate-400">{userData?.assistantName}: </span>
                      {item.response}
                    </p>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] text-cyan-400 hover:underline pt-1"
                      >
                        <FaExternalLinkAlt className="text-[9px]" /> Reopen action
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-4 border-t border-slate-800 flex justify-between">
              <button
                onClick={() => setHistory([])}
                className="text-xs text-red-400 hover:underline"
              >
                Clear History
              </button>
              <button
                onClick={() => setShowHistory(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FaCog className="text-cyan-400 text-lg" />
                <h3 className="font-bold text-lg">Assistant Settings</h3>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            {/* Voice Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Speech Voice</label>
              <select
                value={selectedVoice || ""}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-400"
              >
                {voices.map((v, i) => (
                  <option key={i} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            {/* Speech Language */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Recognition Language</label>
              <select
                value={recognitionLang}
                onChange={(e) => setRecognitionLang(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-400"
              >
                <option value="en-IN">English (India - Hinglish friendly)</option>
                <option value="hi-IN">Hindi (India)</option>
                <option value="en-US">English (United States)</option>
                <option value="en-GB">English (United Kingdom)</option>
              </select>
            </div>

            {/* Voice Rate Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <label className="font-semibold">Speech Speed</label>
                <span>{voiceRate}x</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.4"
                step="0.1"
                value={voiceRate}
                onChange={(e) => setVoiceRate(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            {/* Wake Word Mode Toggle */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
              <div>
                <h4 className="text-xs font-semibold text-white">Wake Word Mode</h4>
                <p className="text-[11px] text-slate-400">
                  Responds automatically when you say "{userData?.assistantName || "Assistant"}"
                </p>
              </div>
              <button
                onClick={() => setWakeWordMode(!wakeWordMode)}
                className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                  wakeWordMode ? "bg-cyan-500" : "bg-slate-700"
                }`}
              >
                <span
                  className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                    wakeWordMode ? "right-0.5" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            <button
              onClick={() => {
                setShowSettings(false);
                speak("Settings updated successfully!");
              }}
              className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              Save & Test Voice
            </button>
          </div>
        </div>
      )}

      {/* BUILT-IN CALCULATOR MODAL */}
      {showCalcModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-xs bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <FaCalculator className="text-cyan-400" />
                <h3 className="font-bold text-sm">Assistant Calculator</h3>
              </div>
              <button
                onClick={() => setShowCalcModal(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            {/* Calc Screen */}
            <div className="w-full h-14 bg-slate-950 border border-slate-800 rounded-xl px-4 flex items-center justify-end text-xl font-mono text-cyan-300 overflow-x-auto">
              {calcInput || "0"}
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-4 gap-2 text-sm font-semibold">
              {["C", "(", ")", "/"].map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    if (k === "C") setCalcInput("");
                    else setCalcInput((p) => p + k);
                  }}
                  className="p-3 rounded-xl bg-slate-800 text-cyan-400 hover:bg-slate-700 transition"
                >
                  {k}
                </button>
              ))}
              {["7", "8", "9", "*"].map((k) => (
                <button
                  key={k}
                  onClick={() => setCalcInput((p) => p + k)}
                  className="p-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 transition"
                >
                  {k}
                </button>
              ))}
              {["4", "5", "6", "-"].map((k) => (
                <button
                  key={k}
                  onClick={() => setCalcInput((p) => p + k)}
                  className="p-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 transition"
                >
                  {k}
                </button>
              ))}
              {["1", "2", "3", "+"].map((k) => (
                <button
                  key={k}
                  onClick={() => setCalcInput((p) => p + k)}
                  className="p-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 transition"
                >
                  {k}
                </button>
              ))}
              {["0", ".", "="].map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    if (k === "=") {
                      try {
                        // eslint-disable-next-line no-eval
                        const res = Function(`'use strict'; return (${calcInput})`)();
                        setCalcInput(String(res));
                        speak(`The answer is ${res}`);
                      } catch (err) {
                        setCalcInput("Error");
                      }
                    } else {
                      setCalcInput((p) => p + k);
                    }
                  }}
                  className={`p-3 rounded-xl transition ${
                    k === "="
                      ? "col-span-2 bg-cyan-500 text-slate-950 hover:bg-cyan-400 font-bold"
                      : "bg-slate-950 hover:bg-slate-800 text-slate-200"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Home;
