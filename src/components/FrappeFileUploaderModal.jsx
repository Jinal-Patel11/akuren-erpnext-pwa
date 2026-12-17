import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Folder,
  Link2,
  Lock,
  Monitor,
  SwitchCamera,
  Unlock,
  X,
} from 'lucide-react';
import { fetchFilesInFolder, searchLibraryFiles } from '../api/listTools';
import { resolveFileUrl } from '../api/client';

export default function FrappeFileUploaderModal({
  initialFile = null,
  accept = '.csv,.xlsx,.xls',
  restrictionsText = '.csv, .xlsx up to 25 MB',
  onClose,
  onSelectResult,
}) {
  const { t } = useTranslation();
  const deviceInputRef = useRef(null);
  const cameraFallbackInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [view, setView] = useState('home'); // 'home' | 'library' | 'link' | 'camera'
  const [dragOver, setDragOver] = useState(false);
  const [allPrivate, setAllPrivate] = useState(false);
  const [stagedFile, setStagedFile] = useState(initialFile);
  const [error, setError] = useState('');

  // Library state (Image 4)
  const [libraryQuery, setLibraryQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState(() => new Set(['Home']));
  const [folderContents, setFolderContents] = useState({});
  const [loadingFolders, setLoadingFolders] = useState({});
  const [searchResults, setSearchResults] = useState([]);
  const [searchingLibrary, setSearchingLibrary] = useState(false);
  const [selectedLibraryFile, setSelectedLibraryFile] = useState(null);

  // Web link state (Image 5)
  const [webLinkUrl, setWebLinkUrl] = useState('');

  // Camera state (Image 6)
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraError, setCameraError] = useState('');
  const [capturedPhotos, setCapturedPhotos] = useState([]);

  // Load initial Home folder when opening Library
  useEffect(() => {
    if (view !== 'library') return;
    if (!folderContents.Home) {
      loadFolder('Home');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // Debounced search inside Library
  useEffect(() => {
    if (view !== 'library') return undefined;
    const q = libraryQuery.trim();
    if (!q) {
      setSearchResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      setSearchingLibrary(true);
      searchLibraryFiles(q)
        .then((rows) => setSearchResults(rows || []))
        .finally(() => setSearchingLibrary(false));
    }, 260);
    return () => clearTimeout(timer);
  }, [view, libraryQuery]);

  // Camera lifecycle
  useEffect(() => {
    if (view !== 'camera') {
      stopCamera();
      return undefined;
    }
    let cancelled = false;
    setCameraError('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t('listTools.cameraNotSupported'));
      return undefined;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(t('listTools.cameraUnavailable'));
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [view, facingMode, t]);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  }

  async function loadFolder(folderName) {
    setLoadingFolders((prev) => ({ ...prev, [folderName]: true }));
    try {
      const { files } = await fetchFilesInFolder(folderName, 0, 50);
      setFolderContents((prev) => ({ ...prev, [folderName]: files }));
      if (folderName === 'Home') {
        const attachmentsNode = (files || []).find(
          (f) => f.is_folder && (f.name === 'Home/Attachments' || f.file_name === 'Attachments')
        );
        if (attachmentsNode) {
          setExpandedFolders((prev) => new Set([...prev, attachmentsNode.name]));
          fetchFilesInFolder(attachmentsNode.name, 0, 50)
            .then((sub) => {
              setFolderContents((prev) => ({ ...prev, [attachmentsNode.name]: sub.files || [] }));
            })
            .catch(() => {});
        }
      }
    } finally {
      setLoadingFolders((prev) => ({ ...prev, [folderName]: false }));
    }
  }

  function handleToggleFolder(folderName) {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderName)) {
        next.delete(folderName);
      } else {
        next.add(folderName);
        if (!folderContents[folderName]) {
          loadFolder(folderName);
        }
      }
      return next;
    });
  }

  function handleTakePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const filename = `camera-${Date.now()}.jpg`;
        const file = new File([blob], filename, { type: 'image/jpeg' });
        const previewUrl = URL.createObjectURL(blob);
        setCapturedPhotos((prev) => [...prev, { file, previewUrl, filename }]);
        setStagedFile(file);
      },
      'image/jpeg',
      0.9
    );
  }

  function handleUploadConfirm() {
    setError('');
    if (view === 'link') {
      const trimmed = webLinkUrl.trim();
      if (!trimmed) {
        setError(t('listTools.enterWebLinkError'));
        return;
      }
      const fname = trimmed.split('/').pop() || trimmed;
      onSelectResult?.({
        file: null,
        fileUrl: trimmed,
        fileName: fname,
        isPrivate: allPrivate,
      });
      return;
    }

    if (view === 'library') {
      if (!selectedLibraryFile?.file_url) {
        setError(t('listTools.selectLibraryFileError'));
        return;
      }
      onSelectResult?.({
        file: null,
        fileUrl: selectedLibraryFile.file_url,
        fileName: selectedLibraryFile.file_name || selectedLibraryFile.name,
        isPrivate: allPrivate,
      });
      return;
    }

    if (!stagedFile) {
      setError(t('listTools.selectImportFile'));
      return;
    }

    onSelectResult?.({
      file: stagedFile,
      fileUrl: '',
      fileName: stagedFile.name,
      isPrivate: allPrivate,
    });
  }

  function renderFolderNodes(folderName, depth = 0) {
    const isExpanded = expandedFolders.has(folderName);
    const items = folderContents[folderName] || [];
    const isLoading = loadingFolders[folderName];

    return (
      <div key={folderName} className="fu-tree-branch">
        <button
          type="button"
          className="fu-tree-row fu-tree-folder"
          style={{ paddingLeft: depth * 18 + 6 }}
          onClick={() => handleToggleFolder(folderName)}
        >
          <span className="fu-tree-left">
            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <Folder size={15} className="fu-folder-icon" />
            <span>{folderName.split('/').pop()}</span>
          </span>
        </button>

        {isExpanded && (
          <div className="fu-tree-children">
            {isLoading && (
              <div className="fu-tree-status" style={{ paddingLeft: (depth + 1) * 18 + 8 }}>
                {t('common.loading')}
              </div>
            )}
            {!isLoading && items.length === 0 && (
              <div className="fu-tree-status" style={{ paddingLeft: (depth + 1) * 18 + 8 }}>
                {t('common.noData')}
              </div>
            )}
            {items.map((node) => {
              if (node.is_folder) {
                return renderFolderNodes(node.name, depth + 1);
              }
              const isSelected = selectedLibraryFile?.name === node.name;
              const label = node.file_name || node.name;
              return (
                <div
                  key={node.name}
                  className={`fu-tree-row fu-tree-file ${isSelected ? 'selected' : ''}`}
                  style={{ paddingLeft: (depth + 1) * 18 + 8 }}
                  onClick={() => {
                    setSelectedLibraryFile(node);
                    setError('');
                  }}
                >
                  <span className="fu-tree-left">
                    <span className="fu-file-dot">•</span>
                    <span className="fu-file-name">{label}</span>
                  </span>
                  {node.file_url && (
                    <a
                      href={resolveFileUrl(node.file_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="fu-file-ext-link"
                      onClick={(e) => e.stopPropagation()}
                      title={label}
                    >
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="modal-backdrop fu-backdrop" onClick={onClose}>
      <div className="fu-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{view === 'camera' ? t('listTools.cameraTitle') : t('listTools.uploadModalTitle')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose} aria-label={t('common.close')}>
            <X size={16} />
          </button>
        </div>

        <div className="fu-body">
          {view === 'home' && (
            <>
              <input
                ref={deviceInputRef}
                type="file"
                accept={accept}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setStagedFile(f);
                    setError('');
                  }
                }}
              />

              <div
                className={`fu-dropzone ${dragOver ? 'dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer?.files?.[0];
                  if (f) {
                    setStagedFile(f);
                    setError('');
                  }
                }}
              >
                {stagedFile ? (
                  <div className="fu-staged-card">
                    <div className="fu-staged-info">
                      <FileText size={20} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      <div>
                        <div className="fu-staged-name">{stagedFile.name}</div>
                        <div className="fu-staged-meta">
                          {Math.max(1, Math.round((stagedFile.size || 0) / 1024))} KB ·{' '}
                          {allPrivate ? t('listTools.privateLabel') : t('listTools.publicLabel')}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="qe-close-btn"
                        onClick={() => setAllPrivate((v) => !v)}
                        title={allPrivate ? t('listTools.setAllPublic') : t('listTools.setAllPrivate')}
                      >
                        {allPrivate ? <Lock size={14} /> : <Unlock size={14} />}
                      </button>
                      <button
                        type="button"
                        className="qe-close-btn"
                        onClick={() => setStagedFile(null)}
                        title={t('common.delete')}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="fu-drop-title">{t('listTools.dragDropOrUploadFrom')}</div>
                    <div className="fu-source-grid">
                      <button
                        type="button"
                        className="fu-source-btn"
                        onClick={() => deviceInputRef.current?.click()}
                      >
                        <span className="fu-source-circle">
                          <Monitor size={17} />
                        </span>
                        <span>{t('listTools.sourceMyDevice')}</span>
                      </button>

                      <button
                        type="button"
                        className="fu-source-btn"
                        onClick={() => {
                          setError('');
                          setView('library');
                        }}
                      >
                        <span className="fu-source-circle">
                          <Folder size={17} />
                        </span>
                        <span>{t('listTools.sourceLibrary')}</span>
                      </button>

                      <button
                        type="button"
                        className="fu-source-btn"
                        onClick={() => {
                          setError('');
                          setView('link');
                        }}
                      >
                        <span className="fu-source-circle">
                          <Link2 size={17} />
                        </span>
                        <span>{t('listTools.sourceLink')}</span>
                      </button>

                      <button
                        type="button"
                        className="fu-source-btn"
                        onClick={() => {
                          setError('');
                          setView('camera');
                        }}
                      >
                        <span className="fu-source-circle">
                          <Camera size={17} />
                        </span>
                        <span>{t('listTools.sourceCamera')}</span>
                      </button>
                    </div>
                    <div className="fu-drop-hint">{restrictionsText}</div>
                  </>
                )}
              </div>
            </>
          )}

          {view === 'library' && (
            <div className="fu-subview">
              <button
                type="button"
                className="fu-back-link"
                onClick={() => {
                  setError('');
                  setView('home');
                }}
              >
                ← {t('listTools.backToUploadFiles')}
              </button>

              <input
                type="search"
                className="qe-input fu-search-input"
                placeholder={t('listTools.searchFilenameOrExt')}
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                autoFocus
              />

              <div className="fu-tree-box">
                {libraryQuery.trim() ? (
                  searchingLibrary ? (
                    <div className="fu-tree-status">{t('common.loading')}</div>
                  ) : searchResults.length === 0 ? (
                    <div className="fu-tree-status">{t('common.noData')}</div>
                  ) : (
                    searchResults.map((node) => {
                      const isSelected = selectedLibraryFile?.name === node.name;
                      const label = node.file_name || node.name;
                      return (
                        <div
                          key={node.name}
                          className={`fu-tree-row fu-tree-file ${isSelected ? 'selected' : ''}`}
                          onClick={() => {
                            setSelectedLibraryFile(node);
                            setError('');
                          }}
                        >
                          <span className="fu-tree-left">
                            <span className="fu-file-dot">•</span>
                            <span className="fu-file-name">{label}</span>
                          </span>
                          {node.file_url && (
                            <a
                              href={resolveFileUrl(node.file_url)}
                              target="_blank"
                              rel="noreferrer"
                              className="fu-file-ext-link"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )
                ) : (
                  renderFolderNodes('Home', 0)
                )}
              </div>
            </div>
          )}

          {view === 'link' && (
            <div className="fu-subview">
              <button
                type="button"
                className="fu-back-link"
                onClick={() => {
                  setError('');
                  setView('home');
                }}
              >
                ← {t('listTools.backToUploadFiles')}
              </button>

              <input
                type="url"
                className="qe-input"
                placeholder={t('listTools.attachWebLinkPlaceholder')}
                value={webLinkUrl}
                onChange={(e) => setWebLinkUrl(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {view === 'camera' && (
            <div className="fu-camera-view">
              {cameraError ? (
                <div className="fu-camera-fallback">
                  <p>{cameraError}</p>
                  <input
                    ref={cameraFallbackInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setStagedFile(f);
                        setView('home');
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => cameraFallbackInputRef.current?.click()}
                  >
                    <Camera size={14} /> {t('listTools.captureFromDeviceCamera')}
                  </button>
                </div>
              ) : (
                <div className="fu-video-wrap">
                  <video ref={videoRef} autoPlay playsInline muted className="fu-video" />
                </div>
              )}

              {capturedPhotos.length === 0 ? (
                <div className="fu-no-images">{t('listTools.noImagesCaptured')}</div>
              ) : (
                <div className="fu-captured-row">
                  {capturedPhotos.map((p, idx) => (
                    <div key={p.filename} className="fu-captured-thumb">
                      <img src={p.previewUrl} alt={p.filename} />
                      <button
                        type="button"
                        className="fu-thumb-del"
                        onClick={() => {
                          setCapturedPhotos((prev) => prev.filter((_, i) => i !== idx));
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="error-text" style={{ marginTop: 10 }}>
              {error}
            </div>
          )}
        </div>

        <div className="fu-footer">
          {view === 'camera' ? (
            <>
              <button
                type="button"
                className="qe-edit-full-btn"
                onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <SwitchCamera size={14} />
                  {t('listTools.switchCamera')}
                </span>
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                {capturedPhotos.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      const last = capturedPhotos[capturedPhotos.length - 1];
                      if (last?.file) {
                        setStagedFile(last.file);
                        setView('home');
                      }
                    }}
                  >
                    {t('common.done')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleTakePhoto}
                  disabled={Boolean(cameraError)}
                >
                  {t('listTools.takePhoto')}
                </button>
              </div>
            </>
          ) : (
            <div className="fu-footer-right">
              <button
                type="button"
                className="qe-edit-full-btn"
                onClick={() => setAllPrivate((v) => !v)}
              >
                {allPrivate ? t('listTools.setAllPublic') : t('listTools.setAllPrivate')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleUploadConfirm}
              >
                {t('listTools.uploadBtn')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
