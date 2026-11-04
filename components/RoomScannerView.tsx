import React, { useState, useEffect, useRef } from 'react';
import {
  Maximize2,
  Minimize2,
  ExternalLink,
  Compass,
  Layers,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Box,
  Share2,
  FileText,
  DollarSign,
  AlertCircle,
  HelpCircle,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { RoomScanData, StandardConfig, RoomIntakeItem } from '../types';
import { saveRoomIntake, getRoomIntakes } from '../services/storageService';

interface RoomScannerViewProps {
  config: StandardConfig;
  onNavigateToIntake?: () => void;
  onNavigateToQuote?: () => void;
  onRoomImported?: (room: RoomIntakeItem) => void;
}

export const RoomScannerView: React.FC<RoomScannerViewProps> = ({
  config,
  onNavigateToIntake,
  onNavigateToQuote,
  onRoomImported,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [recentScan, setRecentScan] = useState<RoomScanData | null>(() => {
    try {
      const saved = localStorage.getItem('restore_renew_last_room_scan');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [targetRoomName, setTargetRoomName] = useState('Living Room (AR Measured)');
  const [targetCategory, setTargetCategory] = useState<'1' | '2' | '3'>('1');
  const [targetClass, setTargetClass] = useState<'1' | '2' | '3' | '4'>('2');
  const [importSuccessMsg, setImportSuccessMsg] = useState('');

  // Listen for postMessage from the room scanner iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data) return;

      if (event.data.type === 'ROOM_SCAN_COMPLETED') {
        const scanData: RoomScanData = event.data.payload;
        setRecentScan(scanData);
        setImportSuccessMsg(`Spatial scan received: ${scanData.measurements.areaSqFt} SF, ${scanData.measurements.perimeterFeet} LF perimeter!`);
        setTimeout(() => setImportSuccessMsg(''), 6000);
      } else if (event.data.type === 'CLOSE_SCANNER') {
        setIsFullscreen(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleApplyToClaim = () => {
    if (!recentScan) return;

    const length = recentScan.measurements.estimatedDimensions.lengthFt || Math.sqrt(recentScan.measurements.areaSqFt) || 12;
    const width = recentScan.measurements.estimatedDimensions.widthFt || (recentScan.measurements.areaSqFt / length) || 10;
    const height = recentScan.measurements.estimatedDimensions.standardCeilingHeightFt || 8.0;

    // S500 Equipment recommendations based on square footage
    const sf = recentScan.measurements.areaSqFt;
    // S500 standard: 1 air mover per 50-70 SF of affected floor plus offsets
    const airMovers = Math.max(2, Math.ceil(sf / 60));
    // S500 standard: 1 LGR dehum per 400-500 SF for Class 2
    const dehumUnits = Math.max(1, Math.ceil(sf / 450));

    const newRoom: RoomIntakeItem = {
      id: `room-${Date.now()}`,
      roomName: targetRoomName || 'Scanned Room',
      lengthFt: parseFloat(length.toFixed(1)),
      widthFt: parseFloat(width.toFixed(1)),
      heightFt: height,
      category: targetCategory,
      evaporationClass: targetClass,
      affectedMaterials: ['Oak / Engineered Hardwood', 'Gypsum Drywall Base', 'MDF Baseboards'],
      affectedWme: 32.5,
      dryStandardWme: 11.0,
      notes: `Spatial AR scan: ${recentScan.pointsCount} wall corners, ${recentScan.measurements.perimeterFeet} LF perimeter, ${recentScan.measurements.areaSqFt} SF floor area. Enclosed polygon Shoelace formula.`,
      recommendedAirMovers: airMovers,
      recommendedDehumUnits: dehumUnits,
    };

    saveRoomIntake(newRoom);
    setImportSuccessMsg(`&check; Room "${newRoom.roomName}" saved to claim intake with ${recentScan.measurements.areaSqFt} SF!`);

    if (onRoomImported) {
      onRoomImported(newRoom);
    }
  };

  const handleOpenStandalone = () => {
    window.open('/room-scanner.html', '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-600">
              <Box className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">Spatial 3D Room Scanner</h2>
                <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                  WebXR + Vision AR
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-600 mt-1">
                Scan rooms with your smartphone camera, trace walls with spatial markers, and calculate square footage &amp; linear perimeter using the 2D Shoelace algorithm for IICRC S500 claims.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={handleOpenStandalone}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-300"
              title="Open full-screen PWA in separate tab for best WebXR camera performance"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Standalone PWA</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Scanner'}</span>
            </button>
          </div>
        </div>

        {importSuccessMsg && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{importSuccessMsg}</span>
          </div>
        )}
      </div>

      {/* Main Viewport Container */}
      <div className={`grid grid-cols-1 ${isFullscreen ? 'fixed inset-0 z-[100] bg-slate-950 p-2 md:p-4' : 'lg:grid-cols-12 gap-6'}`}>
        {/* Left Column: The Interactive AR Viewport */}
        <div className={isFullscreen ? 'w-full h-full' : 'lg:col-span-8 flex flex-col'}>
          <div className="relative w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-lg min-h-[520px] md:min-h-[640px] flex-1">
            <iframe
              ref={iframeRef}
              src="/room-scanner.html"
              title="Spatial Room Scanner AR Viewport"
              className="w-full h-full border-0 absolute inset-0"
              allow="camera; xr-spatial-tracking; accelerometer; gyroscope"
            />
            {isFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="absolute top-4 right-4 z-50 px-3 py-2 bg-slate-900/90 text-white text-xs font-bold rounded-lg border border-white/20 backdrop-blur-md flex items-center gap-1.5 hover:bg-slate-800"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Close Fullscreen</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Claim Auto-Populate & Measurement Data Panel */}
        {!isFullscreen && (
          <div className="lg:col-span-4 space-y-5">
            {/* Active Measurement Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-amber-500" />
                  <h3 className="font-bold text-sm text-slate-900">Scanned Spatial Dimensions</h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {recentScan ? recentScan.engine.toUpperCase() : 'Waiting for scan'}
                </span>
              </div>

              {recentScan ? (
                <div className="space-y-4">
                  {/* Metric Display Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                      <div className="text-[10px] font-bold text-slate-500 uppercase">Floor Area</div>
                      <div className="text-xl font-extrabold text-amber-600">
                        {recentScan.measurements.areaSqFt} <span className="text-xs font-bold text-slate-700">SF</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {recentScan.measurements.areaSqM} m²
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                      <div className="text-[10px] font-bold text-slate-500 uppercase">Perimeter</div>
                      <div className="text-xl font-extrabold text-sky-600">
                        {recentScan.measurements.perimeterFeet} <span className="text-xs font-bold text-slate-700">LF</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {recentScan.measurements.perimeterMeters} m
                      </div>
                    </div>
                  </div>

                  {/* Bounding Dimensions */}
                  <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                    <div className="font-bold flex items-center justify-between">
                      <span>Bounding Dimensions:</span>
                      <span>
                        {recentScan.measurements.estimatedDimensions.lengthFt}&apos; L &times; {recentScan.measurements.estimatedDimensions.widthFt}&apos; W &times; 8.0&apos; H
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-700">
                      Calculated from {recentScan.pointsCount} corner anchors via 2D Shoelace algorithm on horizontal plane.
                    </div>
                  </div>

                  {/* Wall Segments Breakdown */}
                  {recentScan.wallSegments && recentScan.wallSegments.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-700">Wall Segments ({recentScan.wallSegments.length}):</div>
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1 text-xs">
                        {recentScan.wallSegments.map((seg, idx) => (
                          <div key={idx} className="flex items-center justify-between py-1 px-2.5 bg-slate-50 rounded-lg text-slate-700 border border-slate-100">
                            <span className="font-semibold text-slate-600">Wall {seg.wallNumber} ({seg.from} &rarr; {seg.to})</span>
                            <span className="font-bold text-slate-900">{seg.lengthFeet} ft ({seg.lengthMeters} m)</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Import Configuration Form */}
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Room Designation:</label>
                      <input
                        type="text"
                        value={targetRoomName}
                        onChange={(e) => setTargetRoomName(e.target.value)}
                        className="w-full text-xs font-medium px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                        placeholder="e.g. Living Room & Foyer"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Water Category:</label>
                        <select
                          value={targetCategory}
                          onChange={(e) => setTargetCategory(e.target.value as any)}
                          className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                        >
                          <option value="1">Category 1 (Clean)</option>
                          <option value="2">Category 2 (Grey)</option>
                          <option value="3">Category 3 (Black)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Evaporation Class:</label>
                        <select
                          value={targetClass}
                          onChange={(e) => setTargetClass(e.target.value as any)}
                          className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                        >
                          <option value="1">Class 1 (Minimal)</option>
                          <option value="2">Class 2 (Significant)</option>
                          <option value="3">Class 3 (Rapid)</option>
                          <option value="4">Class 4 (Deep Bound)</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleApplyToClaim}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save Measurements to Claim Intake</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <Compass className="w-6 h-6 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-700">No Scanned Data Yet</div>
                    <p className="text-[11px] text-slate-500 max-w-[220px] mx-auto">
                      Use the scanner viewport on the left to map wall corners, then tap &quot;Close Room&quot; &amp; &quot;Import to Claim Quote&quot;.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Navigation Cards */}
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold text-slate-700">Restore &amp; Renew Claim Steps:</div>
              <div className="space-y-1.5">
                {onNavigateToIntake && (
                  <button
                    type="button"
                    onClick={onNavigateToIntake}
                    className="w-full p-2.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors text-left"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-amber-500" />
                      <span>Go to Emergency Site Intake</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                )}
                {onNavigateToQuote && (
                  <button
                    type="button"
                    onClick={onNavigateToQuote}
                    className="w-full p-2.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors text-left"
                  >
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      <span>Generate On-Site Quote</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
