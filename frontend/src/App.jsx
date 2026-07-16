import React, { useState, useRef, useEffect } from 'react';
import * as htmlToImage from 'html-to-image';
import {
  Sparkles,
  Upload,
  Download,
  RefreshCw,
  ArrowLeft,
  AlertCircle,
  Check,
  Image,
  Users,
  ChevronRight,
  Zap,
  Target,
  FileJson,
  Clock,
  Trash2,
  Eye,
  X,
  Grid,
  Video,
  Film,
  FileText,
  Layers,
  Tv,
  Activity,
  Volume2
} from 'lucide-react';

// ──────────────────────────────────────────────────────────
// SCREEN STATES
// ──────────────────────────────────────────────────────────
// 'upload'       → Drop JSON file
// 'personas'     → Pick a persona from the JSON
// 'loading'      → Generating image via Gemini
// 'result'       → Display the generated persona board image
// 'history'      → Browse all previously generated boards
// 'historyView'  → View a single board from history

export default function App() {
  const [screen, setScreen] = useState('upload');
  const [brandData, setBrandData] = useState(null);
  const [brandName, setBrandName] = useState('');
  const [personas, setPersonas] = useState([]);
  const [selectedPersona, setSelectedPersona] = useState(0);
  const [generatedImage, setGeneratedImage] = useState(null); // { avatar, background, hasBackground, historyId, ... }
  const [viewMode, setViewMode] = useState('board'); // 'board' | 'avatar' | 'background'
  const [errorMessage, setErrorMessage] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  // History state
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [viewingHistoryItem, setViewingHistoryItem] = useState(null); // metadata object

  // Video Prompt Generation states
  const [selectedVideoBoardId, setSelectedVideoBoardId] = useState('');
  const [videoWorkflowMode, setVideoWorkflowMode] = useState('existing'); // 'existing' | 'manual'
  const [videoAvatarFile, setVideoAvatarFile] = useState(null);
  const [videoBackgroundFile, setVideoBackgroundFile] = useState(null);
  const [videoBoardJsonFile, setVideoBoardJsonFile] = useState(null);
  const [campaignBlueprint, setCampaignBlueprint] = useState({
    campaignGoal: 'Boost Conversions',
    campaignType: 'Product Showcase',
    marketingObjective: 'Sales & Leads',
    visualStyle: 'Cinematic & Premium',
    videoLength: 30,
    targetPlatform: 'HeyGen',
    language: 'English',
    voice: 'Auto',
    aspectRatio: '9:16',
    resolution: '1080×1920',
    cta: 'Shop the collection today'
  });
  const [videoLoadingStep, setVideoLoadingStep] = useState(0);
  const [generatedVideoPackage, setGeneratedVideoPackage] = useState(null);
  const [videoActiveTab, setVideoActiveTab] = useState('master');
  const [videoRenderJob, setVideoRenderJob] = useState(null);
  const [videoRenderHistory, setVideoRenderHistory] = useState([]);
  const [videoRenderBusy, setVideoRenderBusy] = useState(false);
  const [videoRenderError, setVideoRenderError] = useState('');

  // DOM references for dynamic HTML board scaling & image export
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);
  const [scale, setScale] = useState(1);

  const fileInputRef = useRef(null);

  // ── File handling ──────────────────────────────────────

  const processJsonFile = (file) => {
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      setErrorMessage('Please upload a valid .json file.');
      return;
    }
    setErrorMessage('');

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        setBrandData(data);

        // Extract brand info
        const bi = data.brandIdentity || {};
        setBrandName(bi.brandName || file.name.replace('.json', ''));

        // Extract personas
        const profiles = data.idealClientProfiles || [];
        setPersonas(profiles);
        setSelectedPersona(0);

        if (profiles.length === 0) {
          setErrorMessage('No ideal client profiles found in this JSON file.');
          return;
        }

        // Go to persona selection
        setScreen('personas');
      } catch (err) {
        setErrorMessage('Failed to parse JSON file. Please ensure it is valid JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    processJsonFile(e.dataTransfer.files?.[0]);
  };
  const handleFileChange = (e) => processJsonFile(e.target.files?.[0]);

  // ── Generation ─────────────────────────────────────────

  const generateBoard = async () => {
    if (!brandData) return;
    setScreen('loading');
    setErrorMessage('');
    setLoadingStep(0);
    setViewMode('board');

    // Simulate step progression
    const stepTimer1 = setTimeout(() => setLoadingStep(1), 800);
    const stepTimer2 = setTimeout(() => setLoadingStep(2), 2500);
    const stepTimer3 = setTimeout(() => setLoadingStep(3), 5000);

    try {
      const res = await fetch('/api/generate-persona-board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandData,
          personaIndex: selectedPersona,
        }),
      });

      // Safe JSON parsing – guard against empty / HTML error bodies
      const contentType = res.headers.get('content-type') || '';
      let result;
      if (contentType.includes('application/json')) {
        result = await res.json();
      } else {
        const text = await res.text();
        throw new Error(text.trim() || `Server error ${res.status}`);
      }

      if (!res.ok) throw new Error(result.detail || `Server error ${res.status}`);

      setGeneratedImage(result);
      setScreen('result');
    } catch (err) {
      const msg = err.message || 'Connection failed – make sure the backend is running.';
      setErrorMessage(msg);
      setScreen('personas');
    } finally {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);
    }
  };

  const handleRegenerate = () => {
    setGeneratedImage(null);
    setViewMode('board');
    generateBoard();
  };

  const handleReset = () => {
    setScreen('upload');
    setBrandData(null);
    setBrandName('');
    setPersonas([]);
    setSelectedPersona(0);
    setGeneratedImage(null);
    setErrorMessage('');
    setViewMode('board');
  };

  // ── Helper to extract brand colors ────────────────────
  const getBrandColors = (data) => {
    const defaultColors = { primary: '#6366f1', secondary: '#06b6d4' };
    if (!data) return defaultColors;
    const colors = data.brandIdentity?.brandColors || [];
    let primary = null;
    let secondary = null;

    for (const c of colors) {
      const cl = c.trim().toLowerCase();
      if (cl !== '#ffffff' && cl !== '#fff' && cl !== 'white' && !cl.includes('transparent') && cl.startsWith('#')) {
        if (!primary) {
          primary = c.trim();
        } else if (!secondary && c.trim() !== primary) {
          secondary = c.trim();
          break;
        }
      }
    }
    return {
      primary: primary || defaultColors.primary,
      secondary: secondary || primary || defaultColors.secondary
    };
  };

  // ── Dynamic scaling observer for HTML board canvas ─────
  useEffect(() => {
    const handleResize = () => {
      if (!wrapperRef.current || !canvasRef.current) return;
      const wrapperWidth = wrapperRef.current.clientWidth;
      const canvasWidth = 1080;
      const newScale = Math.min(wrapperWidth / canvasWidth, 1);
      setScale(newScale);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    
    let observer;
    if (wrapperRef.current) {
      observer = new ResizeObserver(handleResize);
      observer.observe(wrapperRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (observer) observer.disconnect();
    };
  }, [screen, generatedImage, viewingHistoryItem]);

  const formatVideoError = (err) => {
    if (!err) return '';
    if (typeof err === 'string') return err;
    if (typeof err === 'object') {
      if (err.message) return String(err.message);
      if (err.detail) return typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail);
      if (err.code) return String(err.code);
      try {
        return JSON.stringify(err);
      } catch {
        return 'Video render failed.';
      }
    }
    return String(err);
  };

  // Poll HeyGen live render status until completed or failed
  useEffect(() => {
    const packageId = generatedVideoPackage?.package_id;
    const jobId = videoRenderJob?.job_id;
    const status = videoRenderJob?.status;
    if (!packageId || !jobId || status === 'completed' || status === 'failed') return undefined;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/video/packages/${packageId}/render/${jobId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!data.job) return;
        setVideoRenderJob({
          ...data.job,
          _previewUrl: data.preview_url,
          _downloadUrl: data.download_url,
        });
        if (data.job.status === 'failed' && data.job.error) {
          setVideoRenderError(formatVideoError(data.job.error));
        }
        if (data.job.status === 'completed' || data.job.status === 'failed') {
          fetchVideoRenderHistory(packageId);
        }
      } catch {
        /* ignore transient poll errors */
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [generatedVideoPackage?.package_id, videoRenderJob?.job_id, videoRenderJob?.status]);

  // ── Browser-side PNG Renderer and Exporter ─────────────
  const exportBoardAsPng = () => {
    if (!canvasRef.current) return;
    
    const activeBoardData = screen === 'result' ? generatedImage : viewingHistoryItem;
    const activePersonaName = personas[selectedPersona]?.name || activeBoardData?.personaName || 'persona';
    const activeBrandName = brandName || activeBoardData?.brandName || 'brand';
    
    setErrorMessage('Rendering and exporting high-resolution PNG... Please wait.');
    
    // Temporarily reset zoom/scale transform for crisp rendering
    const originalTransform = canvasRef.current.style.transform;
    canvasRef.current.style.transform = 'none';

    htmlToImage.toPng(canvasRef.current, {
      quality: 0.95,
      pixelRatio: 2, // 2x supersampling for high-quality printing
    })
    .then((dataUrl) => {
      canvasRef.current.style.transform = originalTransform;
      const downloadName = `${activeBrandName.replace(/\s+/g, '_')}_${activePersonaName.replace(/\s+/g, '_')}_persona_board.png`;
      downloadAsset(dataUrl, downloadName);
      setErrorMessage('');
    })
    .catch((err) => {
      canvasRef.current.style.transform = originalTransform;
      setErrorMessage('Export failed: ' + err.message);
    });
  };

  // ── Asset Downloader Helper (Uses Blob URLs for reliability) ──
  const downloadAsset = (urlOrBase64, defaultName) => {
    if (!urlOrBase64) return;
    const link = document.createElement('a');
    
    // Check if it's a relative path or absolute http/https URL
    if (urlOrBase64.startsWith('/') || urlOrBase64.startsWith('http')) {
      link.href = urlOrBase64;
      link.download = defaultName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // It is a base64 string or data URL (convert to Blob to bypass browser security blocks)
    try {
      let base64Data = urlOrBase64;
      if (urlOrBase64.startsWith('data:')) {
        const parts = urlOrBase64.split(',');
        base64Data = parts[1] || parts[0];
      }
      
      const binaryStr = window.atob(base64Data);
      const len = binaryStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      
      const blob = new Blob([bytes], { type: 'image/png' });
      const blobUrl = URL.createObjectURL(blob);
      
      link.href = blobUrl;
      link.download = defaultName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Revoke after download is complete
      setTimeout(() => URL.revokeObjectURL(blobUrl), 200);
    } catch (e) {
      console.error("Blob download failed, falling back to direct navigation:", e);
      link.href = urlOrBase64.startsWith('data:') ? urlOrBase64 : `data:image/png;base64,${urlOrBase64}`;
      link.download = defaultName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // ── History ────────────────────────────────────────────

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/history').catch(() => { throw new Error('Backend not reachable'); });
      const data = await res.json();
      setHistoryItems(data.items || []);
    } catch (err) {
      setErrorMessage('Failed to load history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const openHistory = () => {
    setScreen('history');
    fetchHistory();
  };

  const openVideoDirector = () => {
    setScreen('video_director');
    fetchHistory();
  };

  const handleVideoReset = () => {
    setGeneratedVideoPackage(null);
    setSelectedVideoBoardId('');
    setVideoAvatarFile(null);
    setVideoBackgroundFile(null);
    setVideoBoardJsonFile(null);
    setVideoRenderJob(null);
    setVideoRenderHistory([]);
    setVideoRenderError('');
    setVideoActiveTab('master');
    setScreen('video_director');
  };

  const videoRenderSettings = () => ({
    duration: campaignBlueprint.videoLength || 30,
    platform: campaignBlueprint.targetPlatform || 'HeyGen',
    language: campaignBlueprint.language || 'English',
    voice: campaignBlueprint.voice || 'Auto',
    aspect_ratio: campaignBlueprint.aspectRatio || '9:16',
    resolution: campaignBlueprint.resolution || '1080×1920',
  });

  const fetchVideoRenderHistory = async (packageId) => {
    if (!packageId) return;
    try {
      const res = await fetch(`/api/video/packages/${packageId}/renders`);
      if (!res.ok) return;
      const data = await res.json();
      setVideoRenderHistory(data.jobs || []);
    } catch {
      /* ignore */
    }
  };

  const handleGenerateVideo = async () => {
    const packageId = generatedVideoPackage?.package_id;
    if (!packageId) {
      setVideoRenderError('Missing package id. Regenerate the creative package first.');
      return;
    }
    setVideoRenderBusy(true);
    setVideoRenderError('');
    try {
      const res = await fetch(`/api/video/packages/${packageId}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: videoRenderSettings() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatVideoError(data.detail) || 'Failed to start video render.');
      setVideoRenderJob(data.job);
      setVideoActiveTab('preview');
      await fetchVideoRenderHistory(packageId);
    } catch (err) {
      setVideoRenderError(err.message || 'Video render failed.');
    } finally {
      setVideoRenderBusy(false);
    }
  };

  const readFileAsText = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = (err) => reject(err);
      reader.readAsText(file);
    });
  };

  const handleGenerateVideoPackage = async () => {
    if (videoWorkflowMode === 'existing' && !selectedVideoBoardId) {
      setErrorMessage('Please select a persona board first.');
      return;
    }

    if (videoWorkflowMode === 'manual') {
      if (!videoAvatarFile) {
        setErrorMessage('Please upload a customer avatar image.');
        return;
      }
      if (!videoBoardJsonFile) {
        setErrorMessage('Please upload a persona board JSON file.');
        return;
      }
    }

    setScreen('video_loading');
    setVideoLoadingStep(0);
    setErrorMessage('');

    // Setup animated progress indicators matching backend stages
    const step1 = setTimeout(() => setVideoLoadingStep(1), 1500);
    const step2 = setTimeout(() => setVideoLoadingStep(2), 3500);
    const step3 = setTimeout(() => setVideoLoadingStep(3), 5500);
    const step4 = setTimeout(() => setVideoLoadingStep(4), 7500);
    const step5 = setTimeout(() => setVideoLoadingStep(5), 9000);

    try {
      let response;
      if (videoWorkflowMode === 'existing') {
        response = await fetch('/api/video/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            history_id: selectedVideoBoardId,
            campaign_blueprint: campaignBlueprint
          })
        });
      } else {
        // Simple manual files workflow
        const boardText = await readFileAsText(videoBoardJsonFile);
        
        // Simple client-side JSON validity check
        try {
          JSON.parse(boardText);
        } catch (jErr) {
          throw new Error('Invalid JSON file format.');
        }

        const formData = new FormData();
        formData.append('avatar', videoAvatarFile);
        if (videoBackgroundFile) {
          formData.append('background', videoBackgroundFile);
        }
        formData.append('board_json', boardText);
        formData.append('campaign_blueprint', JSON.stringify(campaignBlueprint));

        response = await fetch('/api/video/generate-simple', {
          method: 'POST',
          body: formData
        });
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Failed to generate video package.');
      }

      // Clear timers
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
      clearTimeout(step4);
      clearTimeout(step5);

      setGeneratedVideoPackage(data);
      setVideoActiveTab('master');
      setVideoRenderJob(null);
      setVideoRenderError('');
      setScreen('video_result');
      if (data.package_id) fetchVideoRenderHistory(data.package_id);
    } catch (err) {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
      clearTimeout(step4);
      clearTimeout(step5);
      setErrorMessage(err.message || 'Generation failed.');
      setScreen('video_director');
    }
  };

  const viewHistoryItem = (item) => {
    setViewingHistoryItem(item);
    setViewMode('board');
    setScreen('historyView');
  };

  const downloadHistoryImage = (item) => {
    const link = document.createElement('a');
    link.href = `/api/history/${item.id}/image`;
    link.download = `${item.brandName}_${item.personaName}_persona_board.${item.fileName?.split('.').pop() || 'png'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const deleteHistoryItem = async (item, e) => {
    if (e) e.stopPropagation();
    if (!confirm(`Delete the persona board for "${item.personaName}" from ${item.brandName}?`)) return;
    try {
      await fetch(`/api/history/${item.id}`, { method: 'DELETE' });
      setHistoryItems(prev => prev.filter(h => h.id !== item.id));
      // If we're viewing this item, go back to history
      if (viewingHistoryItem?.id === item.id) {
        setViewingHistoryItem(null);
        setScreen('history');
      }
    } catch (err) {
      setErrorMessage('Failed to delete.');
    }
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return d.toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    if (bytes > 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(0)} KB`;
  };

  // ── Helper to get brand accent color ───────────────────

  const getBrandAccent = () => {
    if (!brandData) return 'var(--accent)';
    const colors = brandData.brandIdentity?.brandColors || [];
    for (const c of colors) {
      const cl = c.trim().toLowerCase();
      if (cl.startsWith('#') && cl !== '#ffffff' && cl !== '#fff' && cl.length >= 4) {
        return c.trim();
      }
    }
    return 'var(--accent)';
  };

  // ── Render ─────────────────────────────────────────────

  return (
    <div className="app-shell">

      {/* ═══ HEADER ═══ */}
      <header className="app-header">
        <div className="app-logo">
          <div className="app-logo-icon">
            <Sparkles size={20} />
          </div>
          <div>
            <h1>ADNOVA</h1>
            <span>Persona Board Studio</span>
          </div>
        </div>

        <div className="header-actions">
          {/* Video Director button — always visible */}
          <button
            className={`btn-secondary ${screen === 'video_director' || screen === 'video_loading' || screen === 'video_result' ? 'active' : ''}`}
            onClick={openVideoDirector}
          >
            <Video size={14} />
            Video Director
          </button>

          {/* History button — always visible */}
          <button
            className={`btn-secondary ${screen === 'history' || screen === 'historyView' ? 'active' : ''}`}
            onClick={openHistory}
          >
            <Clock size={14} />
            History
          </button>

          {screen !== 'upload' && screen !== 'history' && screen !== 'historyView' && 
           screen !== 'video_director' && screen !== 'video_loading' && screen !== 'video_result' && (
            <button className="btn-secondary" onClick={handleReset}>
              <ArrowLeft size={14} />
              New Upload
            </button>
          )}

          {(screen === 'history' || screen === 'historyView') && (
            <button className="btn-secondary" onClick={handleReset}>
              <Upload size={14} />
              Generate New
            </button>
          )}

          {screen === 'video_result' && (
            <button className="btn-secondary" onClick={handleVideoReset}>
              <ArrowLeft size={14} />
              New Video
            </button>
          )}
        </div>
      </header>

      {/* ═══ ERROR BANNER ═══ */}
      {errorMessage && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '0 40px', marginTop: '16px' }}>
          <div className="error-banner animate-fade-in">
            <AlertCircle size={18} color="var(--danger)" />
            <div className="error-banner-text">{errorMessage}</div>
            <button className="error-banner-close" onClick={() => setErrorMessage('')}>×</button>
          </div>
        </div>
      )}

      {/* ═══ MAIN ═══ */}
      <main className="app-main">

        {/* ─── UPLOAD SCREEN ─── */}
        {screen === 'upload' && (
          <div className="upload-screen animate-fade-in">
            <div className="upload-hero">
              <div className="upload-hero-icon">
                <Image size={30} />
              </div>
              <h2>Generate Premium<br />Customer Persona Boards</h2>
              <p>
                Upload your brand research JSON file and let AI create stunning, 
                Fortune 500-quality persona boards powered by Gemini image generation.
              </p>
            </div>

            <div
              className={`drop-zone ${isDragging ? 'dragging' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="drop-zone-icon" size={36} />
              <div className="drop-zone-text">
                Drop your <strong>.json</strong> file here, or <strong>click to browse</strong>
              </div>
              <div className="drop-zone-hint">
                Accepts brand research JSON files with idealClientProfiles
              </div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden-input"
                accept=".json"
                onChange={handleFileChange}
              />
            </div>

            {/* Quick link to history */}
            <button className="btn-secondary" onClick={openHistory} style={{ padding: '10px 24px' }}>
              <Clock size={15} />
              View Previous Generations
            </button>
          </div>
        )}

        {/* ─── PERSONA SELECTION SCREEN ─── */}
        {screen === 'personas' && (
          <div className="persona-screen animate-fade-in">
            {/* Brand summary */}
            <div className="glass-card brand-summary-bar">
              <div
                className="brand-icon"
                style={{ background: `linear-gradient(135deg, ${getBrandAccent()}, var(--accent-3))` }}
              >
                {brandName.charAt(0).toUpperCase()}
              </div>
              <div className="brand-summary-info">
                <h3>{brandName}</h3>
                <div className="brand-summary-meta">
                  <span className="meta-tag">{brandData?.brandIdentity?.industry || 'General'}</span>
                  <span className="meta-tag">{brandData?.brandIdentity?.geography?.country || 'Global'}</span>
                  <span className="meta-tag">{personas.length} Persona{personas.length !== 1 ? 's' : ''}</span>
                </div>
              </div>
            </div>

            {/* Persona selection */}
            <div className="persona-section-title">Select a persona to generate</div>

            <div className="persona-cards-grid stagger">
              {personas.map((p, idx) => (
                <div
                  key={idx}
                  className={`glass-card persona-card interactive animate-fade-in ${selectedPersona === idx ? 'selected' : ''}`}
                  onClick={() => setSelectedPersona(idx)}
                >
                  <div className="persona-card-content">
                    <div className="persona-card-header">
                      <span className="persona-label">{p.avatarLabel || 'Persona'}</span>
                      <div className="persona-check">
                        {selectedPersona === idx && <Check size={12} color="#fff" />}
                      </div>
                    </div>
                    <div className="persona-card-name">{p.name || 'Unnamed Persona'}</div>
                    <div className="persona-card-summary">{p.summary || 'No summary available.'}</div>
                    <div className="persona-card-stats">
                      <div className="persona-stat">
                        <div className="persona-stat-label">Age</div>
                        <div className="persona-stat-value">{p.age || 'N/A'}</div>
                      </div>
                      <div className="persona-stat">
                        <div className="persona-stat-label">Gender</div>
                        <div className="persona-stat-value">{p.gender || 'N/A'}</div>
                      </div>
                      <div className="persona-stat">
                        <div className="persona-stat-label">Income</div>
                        <div className="persona-stat-value">{p.incomeLevel || 'N/A'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Generate button */}
            <div className="generate-section">
              <button
                className="btn-generate"
                onClick={generateBoard}
                disabled={personas.length === 0}
              >
                <Zap size={18} />
                Generate Persona Board
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* ─── LOADING SCREEN ─── */}
        {screen === 'loading' && (
          <div className="loading-screen animate-scale-in">
            <div className="loading-orb">
              <div className="loading-orb-ring" />
              <div className="loading-orb-ring" />
              <div className="loading-orb-ring" />
              <div className="loading-orb-center" />
            </div>

            <div className="loading-text">
              <h3>Generating Persona Board</h3>
              <p>
                Creating a premium persona board for <strong>{personas[selectedPersona]?.name || 'persona'}</strong> from <strong>{brandName}</strong>
              </p>
            </div>

            <div className="loading-steps">
              <div className={`loading-step ${loadingStep >= 0 ? (loadingStep > 0 ? 'done' : 'active') : ''}`}>
                <span className="loading-step-dot" />
                Extracting brand & persona data
              </div>
              <div className={`loading-step ${loadingStep >= 1 ? (loadingStep > 1 ? 'done' : 'active') : ''}`}>
                <span className="loading-step-dot" />
                Building creative director prompt
              </div>
              <div className={`loading-step ${loadingStep >= 2 ? (loadingStep > 2 ? 'done' : 'active') : ''}`}>
                <span className="loading-step-dot" />
                Gemini is composing the visual
              </div>
              <div className={`loading-step ${loadingStep >= 3 ? 'active' : ''}`}>
                <span className="loading-step-dot" />
                Rendering final persona board
              </div>
            </div>
          </div>
        )}

        {/* ─── RESULT SCREEN ─── */}
        {screen === 'result' && generatedImage && (
          <div className="result-screen animate-fade-in">
            {/* Image/Canvas Viewer */}
            <div className="glass-card image-viewer">
              <div className="view-mode-selector">
                <button 
                  className={`view-mode-btn ${viewMode === 'board' ? 'active' : ''}`}
                  onClick={() => setViewMode('board')}
                >
                  <Sparkles size={13} />
                  Full Board
                </button>
                <button 
                  className={`view-mode-btn ${viewMode === 'avatar' ? 'active' : ''}`}
                  onClick={() => setViewMode('avatar')}
                >
                  <Users size={13} />
                  Avatar Only
                </button>
                {generatedImage.background && (
                  <button 
                    className={`view-mode-btn ${viewMode === 'background' ? 'active' : ''}`}
                    onClick={() => setViewMode('background')}
                  >
                    <Image size={13} />
                    Background Only
                  </button>
                )}
              </div>

              {viewMode === 'board' ? (
                <div 
                  ref={wrapperRef} 
                  className="canvas-wrapper"
                  style={{ 
                    height: `${1350 * scale + 40}px`, 
                    display: 'flex', 
                    alignItems: 'flex-start', 
                    justifyContent: 'center', 
                    overflow: 'hidden' 
                  }}
                >
                  <PersonaBoardRenderer
                    brandData={brandData}
                    persona={personas[selectedPersona]}
                    avatarUrl={generatedImage.avatar ? `data:image/png;base64,${generatedImage.avatar}` : ''}
                    backgroundUrl={generatedImage.background ? `data:image/png;base64,${generatedImage.background}` : ''}
                    creativeBrief={generatedImage.creativeBrief}
                    canvasRef={canvasRef}
                    scale={scale}
                  />
                </div>
              ) : viewMode === 'avatar' ? (
                <div className="view-mode-preview-container checkerboard">
                  <img 
                    src={generatedImage.avatar ? `data:image/png;base64,${generatedImage.avatar}` : ''} 
                    alt="Avatar Asset" 
                    className="view-mode-preview-img" 
                  />
                </div>
              ) : (
                <div className="view-mode-preview-container">
                  <img 
                    src={generatedImage.background ? `data:image/png;base64,${generatedImage.background}` : ''} 
                    alt="Background Asset" 
                    className="view-mode-preview-img" 
                  />
                </div>
              )}

              <div className="image-actions" style={{ flexWrap: 'wrap', gap: '8px' }}>
                <button className="btn-action primary" onClick={exportBoardAsPng} style={{ flex: '1 1 100%' }}>
                  <Download size={16} />
                  Export Full Board PNG
                </button>
                <button className="btn-action" onClick={() => downloadAsset(generatedImage.avatar, `${brandName}_${personas[selectedPersona]?.name || 'persona'}_avatar.png`)}>
                  <Download size={14} />
                  Avatar (PNG)
                </button>
                {generatedImage.background && (
                  <button className="btn-action" onClick={() => downloadAsset(generatedImage.background, `${brandName}_background.png`)}>
                    <Download size={14} />
                    Background
                  </button>
                )}
                <button className="btn-action" onClick={handleRegenerate}>
                  <RefreshCw size={14} />
                  Regenerate
                </button>
                <button className="btn-action" onClick={() => { setScreen('personas'); setGeneratedImage(null); }}>
                  <Users size={14} />
                  Other Persona
                </button>
              </div>
            </div>

            {/* Side panel with persona details */}
            <div className="result-side-panel stagger">

              {/* Persona identity */}
              <div className="glass-card side-panel-card animate-fade-in">
                <h4><Target size={14} /> Persona Identity</h4>
                <div className="persona-detail-name">{personas[selectedPersona]?.name}</div>
                <div className="persona-detail-label">{personas[selectedPersona]?.avatarLabel} Customer</div>
              </div>

              {/* Demographics */}
              <div className="glass-card side-panel-card animate-fade-in">
                <h4><Users size={14} /> Demographics</h4>
                <div className="demo-grid">
                  <div className="demo-cell">
                    <div className="demo-cell-label">Age</div>
                    <div className="demo-cell-value">{personas[selectedPersona]?.age || 'N/A'}</div>
                  </div>
                  <div className="demo-cell">
                    <div className="demo-cell-label">Gender</div>
                    <div className="demo-cell-value">{personas[selectedPersona]?.gender || 'N/A'}</div>
                  </div>
                  <div className="demo-cell">
                    <div className="demo-cell-label">Income</div>
                    <div className="demo-cell-value">{personas[selectedPersona]?.incomeLevel || 'N/A'}</div>
                  </div>
                  <div className="demo-cell">
                    <div className="demo-cell-label">Location</div>
                    <div className="demo-cell-value">{brandData?.brandIdentity?.geography?.country || 'Global'}</div>
                  </div>
                </div>
              </div>

              {/* Psychographics */}
              {personas[selectedPersona]?.psychographics?.length > 0 && (
                <div className="glass-card side-panel-card animate-fade-in">
                  <h4><Sparkles size={14} /> Psychographics</h4>
                  <div className="tag-row">
                    {personas[selectedPersona].psychographics.map((p, i) => (
                      <span key={i} className="info-tag">{p}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Pain Points */}
              {personas[selectedPersona]?.painPoints?.length > 0 && (
                <div className="glass-card side-panel-card animate-fade-in">
                  <h4><AlertCircle size={14} /> Pain Points</h4>
                  <ul className="info-list">
                    {personas[selectedPersona].painPoints.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Buying Motivations */}
              {personas[selectedPersona]?.buyingMotivations?.length > 0 && (
                <div className="glass-card side-panel-card animate-fade-in">
                  <h4><Zap size={14} /> Buying Motivations</h4>
                  <ul className="info-list">
                    {personas[selectedPersona].buyingMotivations.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Platforms */}
              {(personas[selectedPersona]?.platformPreference?.length > 0 || personas[selectedPersona]?.preferredChannels?.length > 0) && (
                <div className="glass-card side-panel-card animate-fade-in">
                  <h4><FileJson size={14} /> Preferred Platforms</h4>
                  <div className="tag-row">
                    {(personas[selectedPersona]?.platformPreference || personas[selectedPersona]?.preferredChannels || []).map((p, i) => (
                      <span key={i} className="platform-tag">{p.replace('_', ' ')}</span>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ─── HISTORY SCREEN (Gallery) ─── */}
        {screen === 'history' && (
          <div className="history-screen animate-fade-in">
            <div className="history-header">
              <div className="history-title-area">
                <div className="history-icon-wrap">
                  <Clock size={24} />
                </div>
                <div>
                  <h2>Generated Boards</h2>
                  <p>{historyItems.length} persona board{historyItems.length !== 1 ? 's' : ''} created</p>
                </div>
              </div>
            </div>

            {historyLoading && (
              <div className="history-loading">
                <div className="loading-orb" style={{ width: 60, height: 60 }}>
                  <div className="loading-orb-ring" />
                  <div className="loading-orb-ring" />
                  <div className="loading-orb-ring" />
                  <div className="loading-orb-center" />
                </div>
                <p style={{ color: 'var(--text-secondary)', marginTop: 16 }}>Loading history...</p>
              </div>
            )}

            {!historyLoading && historyItems.length === 0 && (
              <div className="history-empty">
                <div className="history-empty-icon">
                  <Grid size={40} />
                </div>
                <h3>No boards yet</h3>
                <p>Generated persona boards will appear here. Upload a brand JSON to create your first one.</p>
                <button className="btn-generate" onClick={handleReset} style={{ marginTop: 16 }}>
                  <Zap size={16} />
                  Generate First Board
                </button>
              </div>
            )}

            {!historyLoading && historyItems.length > 0 && (
              <div className="history-grid stagger">
                {historyItems.map((item) => (
                  <div
                    key={item.id}
                    className="glass-card history-card interactive animate-fade-in"
                    onClick={() => viewHistoryItem(item)}
                  >
                    {/* Thumbnail */}
                    <div className="history-card-thumb">
                      <img
                        src={`/api/history/${item.id}/image`}
                        alt={`${item.brandName} - ${item.personaName}`}
                        loading="lazy"
                      />
                      <div className="history-card-overlay">
                        <Eye size={20} />
                        <span>View</span>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="history-card-info">
                      <div className="history-card-brand">{item.brandName}</div>
                      <div className="history-card-persona">{item.personaName}</div>
                      <div className="history-card-meta">
                        <span className="meta-tag">{item.industry}</span>
                        <span className="meta-tag">{item.personaLabel}</span>
                      </div>
                      <div className="history-card-footer">
                        <span className="history-card-date">{formatDate(item.createdAt)}</span>
                        <span className="history-card-size">{formatSize(item.sizeBytes)}</span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="history-card-actions">
                      <button
                        className="history-action-btn"
                        title="Download"
                        onClick={(e) => { e.stopPropagation(); downloadHistoryImage(item); }}
                      >
                        <Download size={14} />
                      </button>
                      <button
                        className="history-action-btn danger"
                        title="Delete"
                        onClick={(e) => deleteHistoryItem(item, e)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── HISTORY VIEW (Single Board) ─── */}
        {screen === 'historyView' && viewingHistoryItem && (() => {
          const isOldBoard = !viewingHistoryItem.brandData;
          return (
            <div className="history-view-screen animate-fade-in">
              {/* Back bar */}
              <div className="history-view-topbar">
                <button className="btn-secondary" onClick={() => setScreen('history')}>
                  <ArrowLeft size={14} />
                  Back to Gallery
                </button>
                <div className="history-view-title">
                  <strong>{viewingHistoryItem.brandName}</strong>
                  <span style={{ color: 'var(--text-muted)', margin: '0 8px' }}>·</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{viewingHistoryItem.personaName}</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {!isOldBoard ? (
                    <>
                      <button className="btn-secondary" onClick={exportBoardAsPng}>
                        <Download size={14} />
                        Export Board PNG
                      </button>
                      <button className="btn-secondary" onClick={() => downloadAsset(`/api/history/${viewingHistoryItem.id}/image?type=avatar`, `${viewingHistoryItem.brandName}_avatar.png`)}>
                        <Download size={14} />
                        Avatar
                      </button>
                      {viewingHistoryItem.hasBackground && (
                        <button className="btn-secondary" onClick={() => downloadAsset(`/api/history/${viewingHistoryItem.id}/image?type=background`, `${viewingHistoryItem.brandName}_background.png`)}>
                          <Download size={14} />
                          Background
                        </button>
                      )}
                    </>
                  ) : (
                    <button className="btn-action primary" onClick={() => downloadAsset(`/api/history/${viewingHistoryItem.id}/image?type=board`, `${viewingHistoryItem.brandName}_persona_board.png`)}>
                      <Download size={14} />
                      Download PNG
                    </button>
                  )}
                  <button className="history-action-btn danger" onClick={(e) => deleteHistoryItem(viewingHistoryItem, e)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Image + Details layout */}
              <div className="history-view-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '30px', alignItems: 'start' }}>
                <div className="glass-card image-viewer">
                  {!isOldBoard && (
                    <div className="view-mode-selector">
                      <button 
                        className={`view-mode-btn ${viewMode === 'board' ? 'active' : ''}`}
                        onClick={() => setViewMode('board')}
                      >
                        <Sparkles size={13} />
                        Full Board
                      </button>
                      <button 
                        className={`view-mode-btn ${viewMode === 'avatar' ? 'active' : ''}`}
                        onClick={() => setViewMode('avatar')}
                      >
                        <Users size={13} />
                        Avatar Only
                      </button>
                      {viewingHistoryItem.hasBackground && (
                        <button 
                          className={`view-mode-btn ${viewMode === 'background' ? 'active' : ''}`}
                          onClick={() => setViewMode('background')}
                        >
                          <Image size={13} />
                          Background Only
                        </button>
                      )}
                    </div>
                  )}

                  {isOldBoard ? (
                    <div className="image-frame">
                      <img
                        src={`/api/history/${viewingHistoryItem.id}/image?type=board`}
                        alt={`${viewingHistoryItem.brandName} - ${viewingHistoryItem.personaName}`}
                      />
                    </div>
                  ) : viewMode === 'board' ? (
                    <div 
                      ref={wrapperRef} 
                      className="canvas-wrapper"
                      style={{ 
                        height: `${1350 * scale + 40}px`, 
                        display: 'flex', 
                        alignItems: 'flex-start', 
                        justifyContent: 'center', 
                        overflow: 'hidden' 
                      }}
                    >
                      <PersonaBoardRenderer
                        brandData={viewingHistoryItem.brandData}
                        persona={viewingHistoryItem.brandData?.idealClientProfiles[viewingHistoryItem.personaIndex] || {}}
                        avatarUrl={`/api/history/${viewingHistoryItem.id}/image?type=avatar`}
                        backgroundUrl={viewingHistoryItem.hasBackground ? `/api/history/${viewingHistoryItem.id}/image?type=background` : ''}
                        creativeBrief={viewingHistoryItem.creativeBrief}
                        canvasRef={canvasRef}
                        scale={scale}
                      />
                    </div>
                  ) : viewMode === 'avatar' ? (
                    <div className="view-mode-preview-container checkerboard">
                      <img 
                        src={`/api/history/${viewingHistoryItem.id}/image?type=avatar`}
                        alt="Avatar Asset" 
                        className="view-mode-preview-img" 
                      />
                    </div>
                  ) : (
                    <div className="view-mode-preview-container">
                      <img 
                        src={`/api/history/${viewingHistoryItem.id}/image?type=background`}
                        alt="Background Asset" 
                        className="view-mode-preview-img" 
                      />
                    </div>
                  )}
                </div>

                <div className="result-side-panel stagger">
                  <div className="glass-card side-panel-card animate-fade-in">
                    <h4><Target size={14} /> Persona Identity</h4>
                    <div className="persona-detail-name">{viewingHistoryItem.personaName}</div>
                    <div className="persona-detail-label">{viewingHistoryItem.personaLabel} Customer</div>
                  </div>

                  <div className="glass-card side-panel-card animate-fade-in">
                    <h4><Users size={14} /> Details</h4>
                    <div className="demo-grid">
                      <div className="demo-cell">
                        <div className="demo-cell-label">Brand</div>
                        <div className="demo-cell-value">{viewingHistoryItem.brandName}</div>
                      </div>
                      <div className="demo-cell">
                        <div className="demo-cell-label">Industry</div>
                        <div className="demo-cell-value" style={{ textTransform: 'capitalize' }}>{viewingHistoryItem.industry}</div>
                      </div>
                      <div className="demo-cell">
                        <div className="demo-cell-label">Age</div>
                        <div className="demo-cell-value">{viewingHistoryItem.age || 'N/A'}</div>
                      </div>
                      <div className="demo-cell">
                        <div className="demo-cell-label">Gender</div>
                        <div className="demo-cell-value">{viewingHistoryItem.gender || 'N/A'}</div>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card side-panel-card animate-fade-in">
                    <h4><Clock size={14} /> Generation Info</h4>
                    <div className="demo-grid" style={{ gridTemplateColumns: '1fr' }}>
                      <div className="demo-cell">
                        <div className="demo-cell-label">Created</div>
                        <div className="demo-cell-value">{formatDate(viewingHistoryItem.createdAt)}</div>
                      </div>
                      <div className="demo-cell">
                        <div className="demo-cell-label">File Size</div>
                        <div className="demo-cell-value">{formatSize(viewingHistoryItem.sizeBytes)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ─── VIDEO DIRECTOR CONFIGURATION SCREEN ─── */}
        {screen === 'video_director' && (
          <div className="video-director-screen animate-fade-in">
            <div className="video-director-header">
              <div className="video-director-title-area">
                <div className="video-icon-wrap">
                  <Film size={24} />
                </div>
                <div>
                  <h2>AI Commercial Video Director</h2>
                  <p>Generate one A–Z master commercial video script from customer persona boards — strategy, scenes, prompts, and validation in a single deliverable.</p>
                </div>
              </div>
            </div>

            {historyItems.length === 0 ? (
              <div className="history-empty">
                <div className="history-empty-icon">
                  <Users size={40} />
                </div>
                <h3>No Customer Personas Available</h3>
                <p>You need to generate at least one customer persona board first before designing a video campaign.</p>
                <button className="btn-generate" onClick={handleReset} style={{ marginTop: 16 }}>
                  <Upload size={16} />
                  Generate Persona Board
                </button>
              </div>
            ) : (
              <div className="video-director-layout">
                {/* Left side form */}
                <div className="glass-card config-card stagger">
                  <h3><Activity size={16} /> Campaign Blueprint Configuration</h3>

                  {/* WORKFLOW MODE SELECTOR */}
                  <div className="view-mode-selector" style={{ margin: '0 0 20px 0', maxWidth: 'none' }}>
                    <button
                      className={`view-mode-btn ${videoWorkflowMode === 'existing' ? 'active' : ''}`}
                      onClick={() => setVideoWorkflowMode('existing')}
                    >
                      <Clock size={13} style={{ marginRight: 4 }} />
                      Use Persona Board
                    </button>
                    <button
                      className={`view-mode-btn ${videoWorkflowMode === 'manual' ? 'active' : ''}`}
                      onClick={() => setVideoWorkflowMode('manual')}
                    >
                      <Upload size={13} style={{ marginRight: 4 }} />
                      Upload Assets Manually
                    </button>
                  </div>
                  
                  {videoWorkflowMode === 'existing' ? (
                    <div className="form-group">
                      <label htmlFor="board-select">Select Target Persona Board</label>
                      <select
                        id="board-select"
                        className="form-control"
                        value={selectedVideoBoardId}
                        onChange={(e) => setSelectedVideoBoardId(e.target.value)}
                      >
                        <option value="">-- Choose generated persona board --</option>
                        {historyItems.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.brandName} - {item.personaName} ({item.personaLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="manual-upload-section video-gen-uploads">
                      <div className="video-gen-section-label">VIDEO GENERATION — Assets</div>

                      {/* AVATAR */}
                      <div>
                        <label className="video-gen-field-label">Avatar Image</label>
                        <div
                          className="drop-zone video-gen-drop"
                          onClick={() => document.getElementById('video-avatar-upload-file').click()}
                        >
                          <Image className="drop-zone-icon" size={22} />
                          <div className="drop-zone-text">
                            {videoAvatarFile
                              ? <span>Selected: <strong>{videoAvatarFile.name}</strong></span>
                              : <span><strong>Upload</strong> avatar image</span>}
                          </div>
                          <input
                            type="file"
                            id="video-avatar-upload-file"
                            accept="image/*"
                            onChange={(e) => setVideoAvatarFile(e.target.files[0])}
                            style={{ display: 'none' }}
                          />
                        </div>
                      </div>

                      {/* BACKGROUND */}
                      <div>
                        <label className="video-gen-field-label">Background Image</label>
                        <div
                          className="drop-zone video-gen-drop"
                          onClick={() => document.getElementById('video-background-upload-file').click()}
                        >
                          <Image className="drop-zone-icon" size={22} />
                          <div className="drop-zone-text">
                            {videoBackgroundFile
                              ? <span>Selected: <strong>{videoBackgroundFile.name}</strong></span>
                              : <span><strong>Upload</strong> background image</span>}
                          </div>
                          <input
                            type="file"
                            id="video-background-upload-file"
                            accept="image/*"
                            onChange={(e) => setVideoBackgroundFile(e.target.files[0] || null)}
                            style={{ display: 'none' }}
                          />
                        </div>
                      </div>

                      {/* BRAND JSON */}
                      <div>
                        <label className="video-gen-field-label">Brand JSON</label>
                        <div
                          className="drop-zone video-gen-drop"
                          onClick={() => document.getElementById('video-board-upload-file').click()}
                        >
                          <FileJson className="drop-zone-icon" size={22} />
                          <div className="drop-zone-text">
                            {videoBoardJsonFile
                              ? <span>Selected: <strong>{videoBoardJsonFile.name}</strong></span>
                              : <span><strong>Upload</strong> brand / persona board JSON</span>}
                          </div>
                          <input
                            type="file"
                            id="video-board-upload-file"
                            accept=".json"
                            onChange={(e) => setVideoBoardJsonFile(e.target.files[0])}
                            style={{ display: 'none' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="video-gen-settings-panel">
                    <div className="video-gen-section-label">Video Duration</div>
                    <select
                      className="form-control"
                      style={{ maxWidth: 320, marginBottom: 12 }}
                      value={campaignBlueprint.videoLength}
                      onChange={(e) => setCampaignBlueprint(prev => ({ ...prev, videoLength: parseInt(e.target.value, 10) }))}
                      aria-label="Video duration"
                    >
                      <option value="15">15 seconds (Short form)</option>
                      <option value="30">30 seconds (Standard commercial)</option>
                      <option value="60">60 seconds (Extended showcase)</option>
                    </select>

                    <div className="video-gen-section-label">Platform</div>
                    <label className="video-gen-radio">
                      <input type="radio" checked readOnly />
                      <span>HeyGen</span>
                    </label>

                    <div className="video-gen-kv-grid">
                      <div>
                        <span className="video-gen-kv-key">Language</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.language || 'English'}</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Voice</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.voice || 'Auto'}</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Aspect Ratio</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.aspectRatio || '9:16'}</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Resolution</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.resolution || '1080×1920'}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    className="btn-generate"
                    onClick={handleGenerateVideoPackage}
                    disabled={videoWorkflowMode === 'existing' ? !selectedVideoBoardId : (!videoAvatarFile || !videoBoardJsonFile)}
                    style={{ marginTop: 24, width: '100%', padding: '14px' }}
                  >
                    <Sparkles size={16} />
                    Generate Creative Package
                  </button>
                </div>

                {/* Right side preview */}
                <div className="video-director-preview">
                  {videoWorkflowMode === 'existing' && selectedVideoBoardId ? (() => {
                    const board = historyItems.find(h => h.id === selectedVideoBoardId);
                    if (!board) return null;
                    return (
                      <div className="glass-card board-brief-card animate-fade-in stagger">
                        <div className="brief-card-header">
                          <h4>Selected Audience Target</h4>
                          <h3>{board.brandName}</h3>
                          <span>{board.personaName} · {board.personaLabel}</span>
                        </div>

                        <div className="brief-card-visuals">
                          <div className="visual-thumb">
                            <img src={`/api/history/${board.id}/image?type=avatar`} alt="Avatar" />
                            <span>Avatar Presenter</span>
                          </div>
                          {board.hasBackground && (
                            <div className="visual-thumb">
                              <img src={`/api/history/${board.id}/image?type=background`} alt="Background" />
                              <span>Environment Background</span>
                            </div>
                          )}
                        </div>

                        <div className="brief-card-details">
                          <div className="detail-row">
                            <strong>Industry:</strong> <span>{board.industry}</span>
                          </div>
                          <div className="detail-row">
                            <strong>Age:</strong> <span>{board.age || 'N/A'}</span>
                          </div>
                          <div className="detail-row">
                            <strong>Gender:</strong> <span>{board.gender || 'N/A'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })() : videoWorkflowMode === 'manual' && videoAvatarFile ? (
                    <div className="glass-card board-brief-card animate-fade-in stagger">
                      <div className="brief-card-header">
                        <h4>Manual File Uploads</h4>
                        <h3>Raw Assets Preview</h3>
                        <span>{videoBoardJsonFile ? videoBoardJsonFile.name.replace('.json', '') : 'Board JSON'}</span>
                      </div>

                      <div className="brief-card-visuals">
                        <div className="visual-thumb">
                          <img src={URL.createObjectURL(videoAvatarFile)} alt="Uploaded Avatar" />
                          <span>Uploaded Avatar</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="glass-card board-brief-placeholder animate-fade-in">
                      <Users size={32} color="var(--text-muted)" />
                      <p>
                        {videoWorkflowMode === 'existing' 
                          ? 'Select a persona board from the dropdown to review target assets and demographics before generating the script packages.'
                          : 'Upload an avatar image and JSON files to preview details here before running prompt generation.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── VIDEO LOADING SCREEN ─── */}
        {screen === 'video_loading' && (
          <div className="loading-screen animate-scale-in">
            <div className="loading-orb-container">
              <div className="loading-orb" style={{ borderColor: 'var(--accent)', boxShadow: '0 0 40px rgba(99, 102, 241, 0.2)' }}>
                <div className="loading-orb-ring" style={{ borderTopColor: 'var(--accent)' }} />
                <div className="loading-orb-ring" style={{ borderTopColor: 'var(--accent)' }} />
                <div className="loading-orb-ring" style={{ borderTopColor: 'var(--accent)' }} />
                <div className="loading-orb-center" style={{ backgroundColor: 'var(--accent)' }} />
              </div>
            </div>

            <div className="loading-info">
              <h2>AI Video Director Orchestration</h2>
              <p>Gemini AI agents are acting as your advertising creative agency...</p>
            </div>

            <div className="loading-steps-list stagger">
              <div className={`loading-step ${videoLoadingStep >= 0 ? 'active' : ''} ${videoLoadingStep > 0 ? 'completed' : ''}`}>
                <div className="step-icon">
                  {videoLoadingStep > 0 ? <Check size={12} /> : <div className="step-spinner" />}
                </div>
                <span>Creative Director: Analyzing brand assets & persona alignment...</span>
              </div>

              <div className={`loading-step ${videoLoadingStep >= 1 ? 'active' : ''} ${videoLoadingStep > 1 ? 'completed' : ''}`}>
                <div className="step-icon">
                  {videoLoadingStep > 1 ? <Check size={12} /> : videoLoadingStep === 1 ? <div className="step-spinner" /> : null}
                </div>
                <span>Script Writer: Drafting high-persuasion advertising script...</span>
              </div>

              <div className={`loading-step ${videoLoadingStep >= 2 ? 'active' : ''} ${videoLoadingStep > 2 ? 'completed' : ''}`}>
                <div className="step-icon">
                  {videoLoadingStep > 2 ? <Check size={12} /> : videoLoadingStep === 2 ? <div className="step-spinner" /> : null}
                </div>
                <span>Film Director: Building scene package & continuity rules...</span>
              </div>

              <div className={`loading-step ${videoLoadingStep >= 3 ? 'active' : ''} ${videoLoadingStep > 3 ? 'completed' : ''}`}>
                <div className="step-icon">
                  {videoLoadingStep > 3 ? <Check size={12} /> : videoLoadingStep === 3 ? <div className="step-spinner" /> : null}
                </div>
                <span>Camera & Lighting Directors: Structuring visual properties & angles...</span>
              </div>

              <div className={`loading-step ${videoLoadingStep >= 4 ? 'active' : ''} ${videoLoadingStep > 4 ? 'completed' : ''}`}>
                <div className="step-icon">
                  {videoLoadingStep > 4 ? <Check size={12} /> : videoLoadingStep === 4 ? <div className="step-spinner" /> : null}
                </div>
                <span>Compiler: Assembling A–Z Master Commercial Video Script...</span>
              </div>

              <div className={`loading-step ${videoLoadingStep >= 5 ? 'active' : ''}`}>
                <div className="step-icon">
                  {videoLoadingStep >= 5 ? <Check size={12} /> : null}
                </div>
                <span>Packaging MASTER_COMMERCIAL_VIDEO_SCRIPT.txt + creative_package...</span>
              </div>
            </div>
          </div>
        )}

        {/* ─── VIDEO RESULT SCREEN ─── */}
        {screen === 'video_result' && generatedVideoPackage && (
          <div className="video-result-screen animate-fade-in">
            {(() => {
              const masterText = generatedVideoPackage.master_commercial_script
                || generatedVideoPackage.master_prompt_md
                || '';
              const quality = generatedVideoPackage.validation?.overall_score;
              const qualityPassed = generatedVideoPackage.validation?.passed;
              const cp = generatedVideoPackage.creative_package || {};
              const packageId = generatedVideoPackage.package_id;
              const renderStatus = videoRenderJob?.status || null;
              const renderApiMedia = (renderStatus === 'completed' && packageId && videoRenderJob?.job_id)
                ? `/api/video/packages/${packageId}/render/${videoRenderJob.job_id}`
                : null;
              // Always use same-origin API media — never fall back to broken external mock CDNs
              const previewSrc = renderApiMedia ? `${renderApiMedia}/preview` : null;
              const downloadSrc = renderApiMedia ? `${renderApiMedia}/download` : null;

              const downloadMasterTxt = () => {
                const blob = new Blob([masterText || ''], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${packageId || 'video'}_MASTER_COMMERCIAL_VIDEO_SCRIPT.txt`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              };

              const tabContent = () => {
                if (videoActiveTab === 'payload') {
                  return (
                    <pre className="code-block master-script-pre">
                      {JSON.stringify(generatedVideoPackage.heygen_payload, null, 2)}
                    </pre>
                  );
                }
                if (videoActiveTab === 'package') {
                  return (
                    <pre className="code-block master-script-pre">
                      {JSON.stringify(cp, null, 2)}
                    </pre>
                  );
                }
                if (videoActiveTab === 'storyboard') {
                  return (
                    <pre className="code-block master-script-pre">
                      {JSON.stringify(cp.storyboard || generatedVideoPackage.storyboard || {}, null, 2)}
                    </pre>
                  );
                }
                if (videoActiveTab === 'script') {
                  return (
                    <pre className="code-block master-script-pre">
                      {JSON.stringify(cp.script || generatedVideoPackage.script || {}, null, 2)}
                    </pre>
                  );
                }
                if (videoActiveTab === 'scenes') {
                  return (
                    <pre className="code-block master-script-pre">
                      {JSON.stringify(cp.scene_breakdown || cp.scenes || [], null, 2)}
                    </pre>
                  );
                }
                if (videoActiveTab === 'camera') {
                  return (
                    <pre className="code-block master-script-pre">
                      {JSON.stringify({ camera: cp.camera, cinematography: cp.cinematography }, null, 2)}
                    </pre>
                  );
                }
                if (videoActiveTab === 'preview') {
                  return (
                    <div className="video-preview-panel">
                      {renderStatus === 'completed' && previewSrc ? (
                        <video key={previewSrc} className="video-preview-player" controls autoPlay={false} src={previewSrc} />
                      ) : (
                        <div className="video-preview-empty">
                          <Film size={36} />
                          <p>
                            {renderStatus
                              ? `Render is ${renderStatus}. Preview appears when status is Completed.`
                              : 'Click Generate Video below to render a 30s HeyGen commercial from this package.'}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <pre className="code-block master-script-pre">
                    {masterText || 'Master script not available. Re-run Video Director generation with the updated backend.'}
                  </pre>
                );
              };

              const afterTabs = [
                { id: 'package', label: 'Creative Package', icon: Layers },
                { id: 'storyboard', label: 'Storyboard', icon: Grid },
                { id: 'script', label: 'Script', icon: FileText },
                { id: 'scenes', label: 'Scene Breakdown', icon: Film },
                { id: 'camera', label: 'Camera Plan', icon: Eye },
                { id: 'preview', label: 'Preview', icon: Tv },
                { id: 'master', label: 'Full Script', icon: FileText },
                { id: 'payload', label: 'HeyGen JSON', icon: Tv },
              ];

              return (
                <>
                  <div className="video-result-topbar">
                    <div className="topbar-info">
                      <h2>Master Commercial Script Ready</h2>
                      <div className="topbar-meta">
                        <span className="meta-badge">{campaignBlueprint.videoLength || 30}s Duration</span>
                        <span className="meta-badge">HeyGen</span>
                        <span className="meta-badge">{campaignBlueprint.aspectRatio || '9:16'}</span>
                        <span className="meta-badge">{campaignBlueprint.resolution || '1080×1920'}</span>
                        {generatedVideoPackage.voice?.voice_name && (
                          <span className="meta-badge">{generatedVideoPackage.voice.voice_name}</span>
                        )}
                        {quality != null && (
                          <span className={`meta-badge ${qualityPassed ? 'meta-badge-success' : 'meta-badge-warn'}`}>
                            Quality {quality}/100{qualityPassed ? ' ✓' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="topbar-actions">
                      <button type="button" className="btn-action primary" onClick={downloadMasterTxt}>
                        <Download size={14} />
                        Download Master Script (.txt)
                      </button>
                      {generatedVideoPackage.zip_url && (
                        <a
                          href={generatedVideoPackage.zip_url}
                          className="btn-secondary video-dl-link"
                          download
                        >
                          <Download size={14} />
                          ZIP
                        </a>
                      )}
                      <button type="button" className="btn-secondary" onClick={handleVideoReset}>
                        <RefreshCw size={14} />
                        New Campaign
                      </button>
                    </div>
                  </div>

                  <div className="video-master-layout">
                    <div className="video-master-toolbar">
                      <div>
                        <h3>After Generation</h3>
                        <p>
                          Creative Package · Storyboard · Script · Scene Breakdown · Camera Plan · Preview
                        </p>
                      </div>
                      <div className="video-master-toolbar-actions">
                        {afterTabs.map(({ id, label, icon: Icon }) => (
                          <button
                            key={id}
                            type="button"
                            className={`btn-secondary ${videoActiveTab === id ? 'active' : ''}`}
                            onClick={() => setVideoActiveTab(id)}
                          >
                            <Icon size={14} />
                            {label}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="btn-action primary"
                          onClick={() => {
                            const copyMap = {
                              payload: JSON.stringify(generatedVideoPackage.heygen_payload, null, 2),
                              package: JSON.stringify(cp, null, 2),
                              storyboard: JSON.stringify(cp.storyboard || generatedVideoPackage.storyboard || {}, null, 2),
                              script: JSON.stringify(cp.script || generatedVideoPackage.script || {}, null, 2),
                              scenes: JSON.stringify(cp.scene_breakdown || cp.scenes || [], null, 2),
                              camera: JSON.stringify({ camera: cp.camera, cinematography: cp.cinematography }, null, 2),
                              master: masterText,
                              preview: masterText,
                            };
                            navigator.clipboard.writeText(copyMap[videoActiveTab] || masterText);
                          }}
                        >
                          Copy
                        </button>
                      </div>
                    </div>

                    <div className="video-master-body scrollable">
                      {tabContent()}
                    </div>
                  </div>

                  {/* ── VIDEO GENERATION ── */}
                  <div className="video-generation-panel">
                    <div className="video-gen-section-label">VIDEO GENERATION</div>
                    <p className="video-gen-lead">
                      Render a 30-second commercial from this creative package via HeyGen
                      ({campaignBlueprint.aspectRatio || '9:16'} · {campaignBlueprint.resolution || '1080×1920'} · {campaignBlueprint.language || 'English'} · Voice {campaignBlueprint.voice || 'Auto'}).
                    </p>

                    <div className="video-gen-kv-grid video-gen-kv-inline">
                      <div>
                        <span className="video-gen-kv-key">Duration</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.videoLength || 30} sec</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Platform</span>
                        <span className="video-gen-kv-val">HeyGen</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Language</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.language || 'English'}</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Voice</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.voice || 'Auto'}</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Aspect Ratio</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.aspectRatio || '9:16'}</span>
                      </div>
                      <div>
                        <span className="video-gen-kv-key">Resolution</span>
                        <span className="video-gen-kv-val">{campaignBlueprint.resolution || '1080×1920'}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-generate video-gen-cta"
                      onClick={handleGenerateVideo}
                      disabled={videoRenderBusy || (renderStatus && renderStatus !== 'completed' && renderStatus !== 'failed')}
                    >
                      <Video size={16} />
                      {videoRenderBusy ? 'Submitting…' : 'Generate Video'}
                    </button>

                    {videoRenderError && (
                      <div className="error-banner" style={{ marginTop: 12 }}>
                        <AlertCircle size={14} />
                        {videoRenderError}
                      </div>
                    )}

                    <div className="video-gen-section-label" style={{ marginTop: 28 }}>Render Status</div>
                    <div className="render-status-steps">
                      {['queued', 'rendering', 'completed'].map((step) => {
                        const order = { queued: 0, rendering: 1, completed: 2, failed: -1 };
                        const current = order[renderStatus] ?? -1;
                        const stepOrder = order[step];
                        const done = current > stepOrder || (current === stepOrder && step === 'completed');
                        const active = current === stepOrder && step !== 'completed';
                        return (
                          <div
                            key={step}
                            className={`render-status-step ${done ? 'done' : ''} ${active ? 'active' : ''} ${!renderStatus ? '' : ''}`}
                          >
                            <span className="render-status-dot">
                              {done ? <Check size={12} /> : active ? <span className="step-spinner" /> : null}
                            </span>
                            <span>{step.charAt(0).toUpperCase() + step.slice(1)}</span>
                          </div>
                        );
                      })}
                      {renderStatus === 'failed' && (
                        <div className="render-status-step failed">
                          Failed{videoRenderJob?.error ? `: ${formatVideoError(videoRenderJob.error)}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="video-gen-actions-row">
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={renderStatus !== 'completed'}
                        onClick={() => setVideoActiveTab('preview')}
                      >
                        <Eye size={14} />
                        Preview Video
                      </button>
                      {downloadSrc ? (
                        <a className="btn-action primary video-dl-link" href={downloadSrc} download={`${packageId || 'video'}.mp4`}>
                          <Download size={14} />
                          Download MP4
                        </a>
                      ) : (
                        <button type="button" className="btn-action primary" disabled>
                          <Download size={14} />
                          Download MP4
                        </button>
                      )}
                      {generatedVideoPackage.zip_url && (
                        <a className="btn-secondary video-dl-link" href={generatedVideoPackage.zip_url} download>
                          <Download size={14} />
                          Download Creative Package
                        </a>
                      )}
                    </div>

                    <div className="video-gen-section-label" style={{ marginTop: 28 }}>History</div>
                    {videoRenderHistory.length === 0 ? (
                      <p className="video-gen-history-empty">No renders yet for this package.</p>
                    ) : (
                      <ul className="video-gen-history-list">
                        {videoRenderHistory.map((job) => (
                          <li key={job.job_id}>
                            <button
                              type="button"
                              className="video-gen-history-item"
                              onClick={() => {
                                setVideoRenderJob(job);
                                setVideoActiveTab('preview');
                              }}
                            >
                              <span className="mono">{job.job_id}</span>
                              <span className={`meta-badge ${job.status === 'completed' ? 'meta-badge-success' : ''}`}>
                                {job.status}
                              </span>
                              <span className="muted">{job.created_at ? new Date(job.created_at).toLocaleString() : ''}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

      </main>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
// BRAND COLOR UTILITY
// ──────────────────────────────────────────────────────────────

function extractBrandColors(brandData) {
  const defaultColors = { primary: '#6366f1', secondary: '#06b6d4' };
  if (!brandData) return defaultColors;
  const colors = brandData.brandIdentity?.brandColors || [];
  let primary = null;
  let secondary = null;

  for (const c of colors) {
    const cl = c.trim().toLowerCase();
    if (cl !== '#ffffff' && cl !== '#fff' && cl !== 'white' && !cl.includes('transparent') && cl.startsWith('#')) {
      if (!primary) {
        primary = c.trim();
      } else if (!secondary && c.trim() !== primary) {
        secondary = c.trim();
        break;
      }
    }
  }
  return {
    primary: primary || defaultColors.primary,
    secondary: secondary || primary || defaultColors.secondary
  };
}

// ──────────────────────────────────────────────────────────────
// HTML/CSS/FIGMA CANVAS RENDERER COMPONENT
// ──────────────────────────────────────────────────────────────

function PersonaBoardRenderer({ brandData, persona, avatarUrl, backgroundUrl, creativeBrief, canvasRef, scale }) {
  const colors = extractBrandColors(brandData);
  const brandName = brandData?.brandIdentity?.brandName || 'Brand';
  const industry = brandData?.brandIdentity?.industry || 'General';
  const country = brandData?.brandIdentity?.geography?.country || 'Global';
  const primaryProduct = brandData?.brandIdentity?.productInfo?.primary || brandData?.brandIdentity?.productCategories?.primary || '';
  
  return (
    <div 
      className="persona-board-canvas"
      style={{
        '--brand-primary': colors.primary,
        '--brand-secondary': colors.secondary,
        transform: `scale(${scale})`,
        transformOrigin: 'top center'
      }}
      ref={canvasRef}
    >
      {/* Left Visual Column */}
      <div className="board-left-column">
        {/* Background layer */}
        {backgroundUrl ? (
          <div className="board-bg-layer" style={{ backgroundImage: `url(${backgroundUrl})` }} />
        ) : (
          <div className="board-bg-gradient" />
        )}
        <div className="board-bg-glow" />
        
        {/* Avatar layer */}
        <div className="board-avatar-container">
          <img src={avatarUrl} alt="Avatar" className="board-avatar" />
        </div>

        {/* Header */}
        <div className="board-left-header">
          <div className="board-brand-logo">
            {brandName.charAt(0).toUpperCase()}
          </div>
          <div className="board-brand-info">
            <h2>{brandName}</h2>
            <span>{country}</span>
          </div>
        </div>

        {/* Footer info badge */}
        <div className="board-left-footer">
          {primaryProduct && (
            <div className="board-product-card">
              <span>Primary Product Focus</span>
              <h3>{primaryProduct}</h3>
            </div>
          )}
          
          <div className="board-cta-row">
            <span className="board-cta-badge">{brandData?.brandIdentity?.ctaPreference || 'Learn More'}</span>
            <span className="board-industry-badge">{industry}</span>
          </div>
        </div>
      </div>

      {/* Right Information Column */}
      <div className="board-right-column">
        <div className="board-right-header">
          <div className="board-persona-subtitle">
            {persona?.avatarLabel || 'Primary'} Target Persona
          </div>
          <div className="board-persona-title">
            {persona?.name || 'Ideal Customer'}
          </div>
          {persona?.summary && (
            <p className="board-persona-summary">
              "{persona.summary}"
            </p>
          )}
        </div>

        <div className="board-cards-grid">
          {/* Card 1: Demographics */}
          <div className="board-card">
            <div className="board-card-title">
              <Users size={14} />
              Demographics
            </div>
            <div className="board-demo-grid">
              <div className="board-demo-item">
                <span className="board-demo-label">Age</span>
                <span className="board-demo-value">{persona?.age || 'N/A'}</span>
              </div>
              <div className="board-demo-item">
                <span className="board-demo-label">Gender</span>
                <span className="board-demo-value">{persona?.gender || 'N/A'}</span>
              </div>
              <div className="board-demo-item">
                <span className="board-demo-label">Income</span>
                <span className="board-demo-value">{persona?.incomeLevel || 'N/A'}</span>
              </div>
              <div className="board-demo-item">
                <span className="board-demo-label">Location</span>
                <span className="board-demo-value">{country}</span>
              </div>
            </div>
          </div>

          {/* Card 2: Preferred Channels */}
          <div className="board-card">
            <div className="board-card-title">
              <Target size={14} />
              Platforms
            </div>
            <div className="board-tags">
              {(persona?.platformPreference || persona?.preferredChannels || []).map((p, i) => (
                <span key={i} className="board-tag platform">{p.replace('_', ' ')}</span>
              ))}
            </div>
          </div>

          {/* Card 3: Psychographics & Values */}
          {persona?.psychographics?.length > 0 && (
            <div className="board-card board-card-full">
              <div className="board-card-title">
                <Sparkles size={14} />
                Psychographics & Core Values
              </div>
              <div className="board-tags">
                {persona.psychographics.map((p, i) => (
                  <span key={i} className="board-tag">{p}</span>
                ))}
              </div>
            </div>
          )}

          {/* Card 4: Pain Points */}
          {persona?.painPoints?.length > 0 && (
            <div className="board-card">
              <div className="board-card-title">
                <AlertCircle size={14} />
                Pain Points
              </div>
              <ul className="board-bullets">
                {persona.painPoints.slice(0, 3).map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Card 5: Buying Motivations */}
          {persona?.buyingMotivations?.length > 0 && (
            <div className="board-card">
              <div className="board-card-title">
                <Zap size={14} />
                Buying Motivations
              </div>
              <ul className="board-bullets">
                {persona.buyingMotivations.slice(0, 3).map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Card 6: Creative brief details / ad directions */}
          {creativeBrief && (
            <div className="board-card board-card-full">
              <div className="board-card-title">
                <Zap size={14} />
                Brand Voice & Ad Creative Brief
              </div>
              <div className="board-demo-grid" style={{ gridTemplateColumns: '1.2fr 0.8fr' }}>
                <div className="board-voice-style">
                  <div><strong>Tone:</strong> {brandData?.brandIdentity?.tone || 'Premium'}</div>
                  <div style={{ marginTop: '4px' }}><strong>Visual Seed:</strong> {creativeBrief.editorial_style || 'Editorial'}</div>
                </div>
                <div className="board-voice-style">
                  <div><strong>Voice Style:</strong> {persona?.recommendedVoiceStyle || 'Engaging'}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Customer Quote */}
        <div className="board-quote-section">
          <div className="board-quote-icon">“</div>
          <p className="board-quote-text">
            {persona?.productFit ? persona.productFit : `${brandName} fits my daily lifestyle and aesthetic requirements perfectly.`}
          </p>
        </div>

        <div className="board-right-footer">
          <span>Adnova Board Studio</span>
          <span>{new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
        </div>
      </div>
    </div>
  );
}
