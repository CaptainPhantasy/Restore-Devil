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
  FileText,
  DollarSign,
  Sparkles,
  X,
  PlusCircle,
  ClipboardCheck,
  Map,
} from 'lucide-react';
import { RoomScanData, StandardConfig, RoomIntakeItem } from '../types';
import {
  saveRoomIntake,
  getRoomIntakes,
  getActiveIntakeRoomId,
  saveActiveIntakeRoomId,
} from '../services/storageService';

interface RoomScannerViewProps {
  config: StandardConfig;
  onNavigateToIntake?: () => void;
  onNavigateToQuote?: () => void;
  onRoomImported?: (room: RoomIntakeItem) => void;
}

/**
 * Renders a 2D Top-Down SVG Blueprint of the scanned room perimeter
 */
const TopDownPerimeterPreview: React.FC<{ scan: RoomScanData; height?: number }> = ({
  scan,
  height = 170,
}) => {
  const coords = scan.spatialCoordinates || [];
  if (coords.length === 0) {
    return (
      <div
        className="w-full rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-xs text-slate-500"
        style={{ height }}
      >
        No perimeter coordinates recorded yet
      </div>
    );
  }

  // Extract 2D horizontal plane points (x, z) or fallback (pixelX, pixelY)
  const pts2d = coords.map((c: any, idx: number) => ({
    label: c.label || `P${idx + 1}`,
    x: typeof c.x === 'number' ? c.x : (c.pixelX || 0),
    y: typeof c.z === 'number' ? c.z : (c.pixelY || 0),
  }));

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  pts2d.forEach(p => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  });

  const viewW = 280;
  const viewH = height;
  const pad = 28;
  const spanX = Math.max(maxX - minX, 0.5);
  const spanY = Math.max(maxY - minY, 0.5);
  const scale = Math.min((viewW - pad * 2) / spanX, (viewH - pad * 2) / spanY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const mapped = pts2d.map(p => ({
    label: p.label,
    x: viewW / 2 + (p.x - cx) * scale,
    y: viewH / 2 + (p.y - cy) * scale,
  }));

  const pointsAttr = mapped.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="relative w-full rounded-xl overflow-hidden bg-slate-950 border border-sky-500/30 shadow-inner">
      <div className="absolute top-2 left-2.5 z-10 flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
          2D Top-Down Perimeter Blueprint
        </span>
      </div>
      <div className="absolute top-2 right-2.5 z-10 text-[10px] font-mono font-bold text-amber-400">
        {scan.measurements.areaSqFt} SF · {scan.measurements.perimeterFeet} LF
      </div>

      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full block"
        style={{ height }}
      >
        <defs>
          <pattern id="blueprint-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="rgba(56, 189, 248, 0.08)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width={viewW} height={viewH} fill="url(#blueprint-grid)" />

        {/* Enclosed Polygon or Polyline */}
        {scan.isClosedPolygon && mapped.length >= 3 ? (
          <polygon
            points={pointsAttr}
            fill="rgba(14, 165, 233, 0.24)"
            stroke="#34d399"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : (
          <polyline
            points={pointsAttr}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Wall Segment Labels */}
        {mapped.map((p1, idx) => {
          const isLast = idx === mapped.length - 1;
          if (isLast && !scan.isClosedPolygon) return null;
          const p2 = mapped[(idx + 1) % mapped.length];
          const seg = scan.wallSegments?.[idx];
          if (!seg) return null;
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          return (
            <g key={`seg-${idx}`}>
              <rect
                x={mx - 18}
                y={my - 7}
                width="36"
                height="14"
                rx="4"
                fill="rgba(15, 23, 42, 0.9)"
                stroke="rgba(56, 189, 248, 0.4)"
                strokeWidth="1"
              />
              <text
                x={mx}
                y={my + 3}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="8.5"
                fontWeight="bold"
              >
                {seg.lengthFeet}&apos;
              </text>
            </g>
          );
        })}

        {/* Corner Vertex Pins */}
        {mapped.map((pt, idx) => (
          <g key={`pt-${idx}`}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={idx === 0 ? 5.5 : 4.5}
              fill={idx === 0 ? '#10b981' : '#f59e0b'}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={pt.x}
              y={pt.y - 8}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="8.5"
              fontWeight="bold"
            >
              {pt.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const RoomScannerView: React.FC<RoomScannerViewProps> = ({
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

  // Active Emergency Intake rooms & selection for automatic append prompt
  const [intakeRooms, setIntakeRooms] = useState<RoomIntakeItem[]>(() => getRoomIntakes());
  const [selectedIntakeRoomId, setSelectedIntakeRoomId] = useState<string>(() => getActiveIntakeRoomId());

  // Automatic Append Prompt Modal State (triggered when a room is closed)
  const [showAppendPromptModal, setShowAppendPromptModal] = useState(false);

  // Manual New-Room Fallback Fields
  const [targetRoomName, setTargetRoomName] = useState('Living Room (AR Measured)');
  const [targetCategory, setTargetCategory] = useState<'1' | '2' | '3'>('2');
  const [targetClass, setTargetClass] = useState<'1' | '2' | '3' | '4'>('2');
  const [importSuccessMsg, setImportSuccessMsg] = useState('');

  const refreshIntakeRoomsState = () => {
    const rooms = getRoomIntakes();
    setIntakeRooms(rooms);
    const activeId = getActiveIntakeRoomId();
    if (activeId && rooms.some(r => r.id === activeId)) {
      setSelectedIntakeRoomId(activeId);
    } else if (rooms[0]) {
      setSelectedIntakeRoomId(rooms[0].id);
    }
  };

  // Listen for postMessage events from the Room Scanner iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data) return;

      if (
        event.data.type === 'ROOM_CLOSED_EVENT' ||
        event.data.type === 'ROOM_SCAN_COMPLETED'
      ) {
        const scanData: RoomScanData = event.data.payload;
        setRecentScan(scanData);
        refreshIntakeRoomsState();

        // Automatically trigger prompt to append calculated room square footage & perimeter into active Emergency Intake form
        if (scanData && scanData.isClosedPolygon) {
          setShowAppendPromptModal(true);
        } else {
          setImportSuccessMsg(
            `Spatial scan received: ${scanData.measurements.areaSqFt} SF, ${scanData.measurements.perimeterFeet} LF perimeter.`
          );
          setTimeout(() => setImportSuccessMsg(''), 6000);
        }
      } else if (event.data.type === 'CLOSE_SCANNER') {
        setIsFullscreen(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const activeTargetRoom =
    intakeRooms.find(r => r.id === selectedIntakeRoomId) || intakeRooms[0];

  /**
   * Appends the calculated square footage, perimeter, bounding dimensions,
   * and S500 equipment sizing directly into the active Emergency Intake room.
   */
  const handleAppendToActiveIntakeRoom = (navigateAfter: boolean) => {
    if (!recentScan) return;

    const sf = recentScan.measurements.areaSqFt;
    const lf = recentScan.measurements.perimeterFeet;
    const estLength =
      recentScan.measurements.estimatedDimensions.lengthFt ||
      Math.round(Math.sqrt(sf) * 10) / 10 ||
      14;
    const estWidth =
      recentScan.measurements.estimatedDimensions.widthFt ||
      Math.round((sf / estLength) * 10) / 10 ||
      12;

    const wallSummary = (recentScan.wallSegments || [])
      .map(w => `W${w.wallNumber}: ${w.lengthFeet}'`)
      .join(', ');

    const scanNoteBlock = `[AR Spatial Scan — ${recentScan.pointsCount} Corners Closed]: Measured Floor Area: ${sf} SF (${recentScan.measurements.areaSqM} m²) | Perimeter: ${lf} LF (${recentScan.measurements.perimeterMeters} m) | Bounding: ${estLength}' L × ${estWidth}' W${wallSummary ? ` | Walls (${wallSummary})` : ''}.`;

    if (activeTargetRoom) {
      const heightFt = activeTargetRoom.heightFt || 8;
      const volumeCuFt = sf * heightFt;
      const evapClass = activeTargetRoom.evaporationClass || '2';
      const lgrFactor =
        evapClass === '1' ? 100 : evapClass === '2' ? 50 : evapClass === '3' ? 40 : 60;
      const recommendedDehumUnits = Math.max(1, Math.ceil(volumeCuFt / (lgrFactor * 110)));
      const floorDivisor = evapClass === '1' ? 70 : 50;
      const recommendedAirMovers = Math.max(
        2,
        1 + Math.ceil(sf / floorDivisor) + Math.floor(lf / 14)
      );

      const updatedNotes = activeTargetRoom.notes
        ? `${activeTargetRoom.notes.trim()}\n\n${scanNoteBlock}`
        : scanNoteBlock;

      const updatedRoom: RoomIntakeItem = {
        ...activeTargetRoom,
        lengthFt: parseFloat(estLength.toFixed(1)),
        widthFt: parseFloat(estWidth.toFixed(1)),
        measuredSqFt: sf,
        perimeterLf: lf,
        spatialScanData: recentScan,
        notes: updatedNotes,
        recommendedDehumUnits,
        recommendedAirMovers,
      };

      saveRoomIntake(updatedRoom);
      saveActiveIntakeRoomId(updatedRoom.id);
      refreshIntakeRoomsState();
      setShowAppendPromptModal(false);

      setImportSuccessMsg(
        `Appended ${sf} SF floor area & ${lf} LF perimeter directly into active Emergency Intake form ("${updatedRoom.roomName}")!`
      );

      if (navigateAfter) {
        if (onRoomImported) {
          onRoomImported(updatedRoom);
        } else if (onNavigateToIntake) {
          onNavigateToIntake();
        }
      }
    } else {
      // Fallback if no rooms exist in intake yet
      handleSaveAsNewRoom(navigateAfter);
    }
  };

  /**
   * Saves the scanned measurements as a brand-new room in Emergency Intake
   */
  const handleSaveAsNewRoom = (navigateAfter = true) => {
    if (!recentScan) return;

    const sf = recentScan.measurements.areaSqFt;
    const lf = recentScan.measurements.perimeterFeet;
    const length =
      recentScan.measurements.estimatedDimensions.lengthFt ||
      Math.sqrt(sf) ||
      12;
    const width =
      recentScan.measurements.estimatedDimensions.widthFt ||
      sf / length ||
      10;
    const height =
      recentScan.measurements.estimatedDimensions.standardCeilingHeightFt || 8.0;

    const airMovers = Math.max(2, 1 + Math.ceil(sf / 50) + Math.floor(lf / 14));
    const dehumUnits = Math.max(1, Math.ceil((sf * height) / (50 * 110)));

    const newRoom: RoomIntakeItem = {
      id: `room-${Date.now()}`,
      roomName: targetRoomName || 'Scanned Room',
      lengthFt: parseFloat(length.toFixed(1)),
      widthFt: parseFloat(width.toFixed(1)),
      heightFt: height,
      measuredSqFt: sf,
      perimeterLf: lf,
      spatialScanData: recentScan,
      category: targetCategory,
      evaporationClass: targetClass,
      affectedMaterials: [
        'Oak / Engineered Hardwood',
        'Gypsum Drywall Base',
        'MDF Baseboards',
      ],
      affectedWme: 32.5,
      dryStandardWme: 11.0,
      notes: `[AR Spatial Scan]: ${recentScan.pointsCount} wall corners, ${lf} LF perimeter, ${sf} SF floor area (2D Shoelace formula).`,
      recommendedAirMovers: airMovers,
      recommendedDehumUnits: dehumUnits,
    };

    saveRoomIntake(newRoom);
    saveActiveIntakeRoomId(newRoom.id);
    refreshIntakeRoomsState();
    setShowAppendPromptModal(false);
    setImportSuccessMsg(
      `Created new room "${newRoom.roomName}" in Emergency Intake with ${sf} SF & ${lf} LF!`
    );

    if (navigateAfter && onRoomImported) {
      onRoomImported(newRoom);
    }
  };

  const handleTriggerDemoClosure = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'TRIGGER_DEMO_SCAN' }, '*');
    }
  };

  return (
    <div className="space-y-6">
      {/* Automatic Prompt Modal when Room Perimeter is Closed */}
      {showAppendPromptModal && recentScan && (
        <div className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base">Room Perimeter Closed!</h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Auto-Append Ready
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Append calculated Square Footage &amp; Perimeter to your active Emergency Intake form?
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAppendPromptModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                title="Dismiss prompt"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* 2D Top-Down Perimeter Blueprint Preview */}
              <TopDownPerimeterPreview scan={recentScan} height={155} />

              {/* Scanned Metrics Highlight */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-amber-800">
                    Calculated Area
                  </div>
                  <div className="text-lg font-extrabold text-amber-600 mt-0.5">
                    {recentScan.measurements.areaSqFt} SF
                  </div>
                  <div className="text-[10px] text-amber-700 font-mono">
                    {recentScan.measurements.areaSqM} m²
                  </div>
                </div>

                <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-sky-800">
                    Total Perimeter
                  </div>
                  <div className="text-lg font-extrabold text-sky-600 mt-0.5">
                    {recentScan.measurements.perimeterFeet} LF
                  </div>
                  <div className="text-[10px] text-sky-700 font-mono">
                    {recentScan.measurements.perimeterMeters} m
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-slate-600">
                    Dimensions
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-1 font-mono">
                    {recentScan.measurements.estimatedDimensions.lengthFt}&apos; &times;{' '}
                    {recentScan.measurements.estimatedDimensions.widthFt}&apos;
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {recentScan.pointsCount} Corners
                  </div>
                </div>
              </div>

              {/* Target Active Emergency Intake Room Selector */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Target Emergency Intake Form:
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Active Room Selected
                  </span>
                </div>

                {intakeRooms.length > 0 ? (
                  <select
                    value={selectedIntakeRoomId}
                    onChange={e => setSelectedIntakeRoomId(e.target.value)}
                    className="w-full text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {intakeRooms.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.roomName} (Current: {r.measuredSqFt || r.lengthFt * r.widthFt} SF · Cat{' '}
                        {r.category})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-xs text-slate-600">
                    No existing rooms found — will create &quot;{targetRoomName}&quot;.
                  </div>
                )}

                <div className="text-[11px] text-slate-600 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <strong className="text-slate-800">What will be appended:</strong> Updates{' '}
                  <span className="font-semibold text-slate-900">
                    {activeTargetRoom?.roomName || targetRoomName}
                  </span>{' '}
                  with <strong>{recentScan.measurements.areaSqFt} SF</strong> floor area,{' '}
                  <strong>{recentScan.measurements.perimeterFeet} LF</strong> linear perimeter,{' '}
                  <strong>
                    {recentScan.measurements.estimatedDimensions.lengthFt}&apos; &times;{' '}
                    {recentScan.measurements.estimatedDimensions.widthFt}&apos;
                  </strong>{' '}
                  dimensions, recalculates S500 LGR dehumidifier/air mover counts, and appends wall segment measurements to the field notes.
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleAppendToActiveIntakeRoom(true)}
                  className="flex-1 py-3 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Append to Active Form &amp; Open Intake</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAppendToActiveIntakeRoom(false)}
                  className="py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Append &amp; Stay Here</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                <button
                  type="button"
                  onClick={() => handleSaveAsNewRoom(true)}
                  className="text-sky-600 hover:text-sky-700 font-bold flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Or save as a separate new room entry</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAppendPromptModal(false)}
                  className="text-slate-500 hover:text-slate-700 font-semibold"
                >
                  Review Later
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-600">
              <Box className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-xl font-bold text-slate-900">Spatial 3D Room Scanner</h2>
                <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                  WebXR + Live 2D Top-Down Map
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-600 mt-1">
                Walk the room to place wall anchors while monitoring the persistent 2D Top-Down Floor Map overlay. Closing a room automatically prompts to append Square Footage &amp; Perimeter into your active Emergency Intake form.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={handleTriggerDemoClosure}
              className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-emerald-300"
              title="Simulate a 4-corner room scan closure and trigger the Emergency Intake auto-append prompt"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Simulate Room Closure</span>
            </button>

            <a
              href="/room-scanner.html"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-300"
              title="Open full-screen PWA in separate tab for mobile WebXR camera performance"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Standalone PWA</span>
            </a>

            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Scanner'}</span>
            </button>
          </div>
        </div>

        {importSuccessMsg && (
          <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{importSuccessMsg}</span>
            </div>
            {onNavigateToIntake && (
              <button
                type="button"
                onClick={onNavigateToIntake}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold shrink-0"
              >
                View in Emergency Intake &rarr;
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Viewport Container */}
      <div
        className={`grid grid-cols-1 ${
          isFullscreen
            ? 'fixed inset-0 z-[100] bg-slate-950 p-2 md:p-4'
            : 'lg:grid-cols-12 gap-6'
        }`}
      >
        {/* Left Column: The Interactive AR Viewport (includes persistent 2D corner minimap inside) */}
        <div className={isFullscreen ? 'w-full h-full' : 'lg:col-span-8 flex flex-col'}>
          <div className="relative w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-lg min-h-[540px] md:min-h-[650px] flex-1">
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
                className="absolute top-4 right-4 z-50 px-3 py-2 bg-slate-900/90 text-white text-xs font-bold rounded-lg border border-white/20 flex items-center gap-1.5 hover:bg-slate-800"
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
                  <Map className="w-4 h-4 text-amber-500" />
                  <h3 className="font-bold text-sm text-slate-900">
                    Scanned Spatial Dimensions
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {recentScan ? recentScan.engine.toUpperCase() : 'Waiting for scan'}
                </span>
              </div>

              {recentScan ? (
                <div className="space-y-4">
                  {/* 2D Top-Down Blueprint Preview inside side panel */}
                  <TopDownPerimeterPreview scan={recentScan} height={150} />

                  {/* Metric Display Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                      <div className="text-[10px] font-bold text-slate-500 uppercase">
                        Floor Area
                      </div>
                      <div className="text-xl font-extrabold text-amber-600">
                        {recentScan.measurements.areaSqFt}{' '}
                        <span className="text-xs font-bold text-slate-700">SF</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {recentScan.measurements.areaSqM} m²
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                      <div className="text-[10px] font-bold text-slate-500 uppercase">
                        Perimeter
                      </div>
                      <div className="text-xl font-extrabold text-sky-600">
                        {recentScan.measurements.perimeterFeet}{' '}
                        <span className="text-xs font-bold text-slate-700">LF</span>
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
                        {recentScan.measurements.estimatedDimensions.lengthFt}&apos; L &times;{' '}
                        {recentScan.measurements.estimatedDimensions.widthFt}&apos; W &times; 8.0&apos; H
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-700">
                      Calculated from {recentScan.pointsCount} corner anchors via 2D Shoelace algorithm.
                    </div>
                  </div>

                  {/* Append to Active Emergency Intake Room Section */}
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">
                        Active Emergency Intake Room:
                      </label>
                      {intakeRooms.length > 0 ? (
                        <select
                          value={selectedIntakeRoomId}
                          onChange={e => setSelectedIntakeRoomId(e.target.value)}
                          className="w-full text-xs font-semibold px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:border-amber-500"
                        >
                          {intakeRooms.map(r => (
                            <option key={r.id} value={r.id}>
                              {r.roomName} ({r.measuredSqFt || r.lengthFt * r.widthFt} SF)
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={targetRoomName}
                          onChange={e => setTargetRoomName(e.target.value)}
                          className="w-full text-xs font-medium px-3 py-2 border border-slate-300 rounded-lg"
                          placeholder="e.g. Living Room & Foyer"
                        />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAppendPromptModal(true)}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Append {recentScan.measurements.areaSqFt} SF &amp;{' '}
                        {recentScan.measurements.perimeterFeet} LF to Active Intake
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveAsNewRoom(true)}
                      className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Save as Separate New Room in Intake</span>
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
                    <p className="text-[11px] text-slate-500 max-w-[230px] mx-auto">
                      Map wall corners in the scanner viewport and tap &quot;Close Room&quot; (or click{' '}
                      <strong>Simulate Room Closure</strong> above) to automatically trigger the Emergency Intake append prompt.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Navigation Cards */}
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold text-slate-700">
                Restore &amp; Renew Claim Steps:
              </div>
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
