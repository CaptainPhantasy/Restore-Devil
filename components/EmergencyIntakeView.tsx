import React, { useState, useRef } from 'react';
import {
  Camera,
  Plus,
  Trash2,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Sliders,
  DollarSign,
  CheckCircle2,
  AlertCircle,
  FileText,
  Layers,
  MapPin,
  RefreshCw,
  X,
  Gauge,
  Check,
  Box,
} from 'lucide-react';
import {
  RoomIntakeItem,
  StandardConfig,
  ImageAttachment,
} from '../types';
import {
  getRoomIntakes,
  saveRoomIntake,
  deleteRoomIntake,
  clearRoomIntakes,
  getActiveIntakeRoomId,
  saveActiveIntakeRoomId,
} from '../services/storageService';
import { analyzeRoomDamage } from '../services/geminiService';

interface EmergencyIntakeViewProps {
  config: StandardConfig;
  onConvertToQuote?: () => void;
  onSendToTranslator?: (combinedNotes: string) => void;
  onOpenScanner?: () => void;
  isOffline?: boolean;
}

const COMMON_ROOM_NAMES = [
  'Kitchen & Pantry',
  'Master Bathroom',
  'Basement Finished Area',
  'Hallway & Entry',
  'Living Room',
  'Guest Bedroom',
  'Utility / Laundry Room',
  'Garage / Crawlspace',
];

const COMMON_MATERIALS = [
  'Gypsum Drywall Base',
  'Oak / Engineered Hardwood',
  'Plywood / OSB Subfloor',
  'MDF Baseboards',
  'Carpet & Rebond Pad',
  'Lower Cabinetry Framing',
  'Cellulose / Batt Insulation',
  'Vinyl Plank / Tile',
];

export const EmergencyIntakeView: React.FC<EmergencyIntakeViewProps> = ({
  config,
  onConvertToQuote,
  onSendToTranslator,
  onOpenScanner,
  isOffline = false,
}) => {
  const [rooms, setRooms] = useState<RoomIntakeItem[]>(() => getRoomIntakes());
  const [activeRoomId, setActiveRoomId] = useState<string>(() => {
    const savedActive = getActiveIntakeRoomId();
    if (savedActive && rooms.some(r => r.id === savedActive)) {
      return savedActive;
    }
    return rooms[0]?.id || '';
  });
  const activeRoom = rooms.find(r => r.id === activeRoomId) || rooms[0];

  // Active Room Form State
  const [roomName, setRoomName] = useState(activeRoom?.roomName || 'Kitchen & Pantry');
  const [lengthFt, setLengthFt] = useState(activeRoom?.lengthFt || 16);
  const [widthFt, setWidthFt] = useState(activeRoom?.widthFt || 14);
  const [heightFt, setHeightFt] = useState(activeRoom?.heightFt || 8);
  const [measuredSqFt, setMeasuredSqFt] = useState<number | undefined>(activeRoom?.measuredSqFt);
  const [perimeterLf, setPerimeterLf] = useState<number | undefined>(activeRoom?.perimeterLf);
  const [category, setCategory] = useState<'1' | '2' | '3'>(activeRoom?.category || '2');
  const [evaporationClass, setEvaporationClass] = useState<'1' | '2' | '3' | '4'>(activeRoom?.evaporationClass || '2');
  const [affectedMaterials, setAffectedMaterials] = useState<string[]>(
    activeRoom?.affectedMaterials || ['Gypsum Drywall Base', 'Plywood / OSB Subfloor', 'MDF Baseboards']
  );
  const [affectedWme, setAffectedWme] = useState<number>(activeRoom?.affectedWme || 36.5);
  const [dryStandardWme, setDryStandardWme] = useState<number>(activeRoom?.dryStandardWme || 10.5);
  const [notes, setNotes] = useState(activeRoom?.notes || '');
  const [image, setImage] = useState<ImageAttachment | null>(activeRoom?.photo || null);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshList = (newSelectedId?: string) => {
    const list = getRoomIntakes();
    setRooms(list);
    if (newSelectedId) {
      setActiveRoomId(newSelectedId);
      saveActiveIntakeRoomId(newSelectedId);
      const sel = list.find(r => r.id === newSelectedId);
      if (sel) loadRoomToEditor(sel);
    } else if (!list.find(r => r.id === activeRoomId) && list[0]) {
      setActiveRoomId(list[0].id);
      saveActiveIntakeRoomId(list[0].id);
      loadRoomToEditor(list[0]);
    }
  };

  const loadRoomToEditor = (r: RoomIntakeItem) => {
    setActiveRoomId(r.id);
    saveActiveIntakeRoomId(r.id);
    setRoomName(r.roomName);
    setLengthFt(r.lengthFt);
    setWidthFt(r.widthFt);
    setHeightFt(r.heightFt);
    setMeasuredSqFt(r.measuredSqFt);
    setPerimeterLf(r.perimeterLf);
    setCategory(r.category);
    setEvaporationClass(r.evaporationClass);
    setAffectedMaterials(r.affectedMaterials);
    setAffectedWme(r.affectedWme);
    setDryStandardWme(r.dryStandardWme);
    setNotes(r.notes);
    setImage(r.photo || null);
  };

  // S500 Equipment calculations for active room (prefers AR-scanned SF & LF when present)
  const areaSqFt = measuredSqFt !== undefined && measuredSqFt > 0
    ? Math.round(measuredSqFt * 10) / 10
    : Math.round(lengthFt * widthFt * 10) / 10;
  const effectivePerimeterLf = perimeterLf !== undefined && perimeterLf > 0
    ? Math.round(perimeterLf * 10) / 10
    : Math.round(2 * (lengthFt + widthFt) * 10) / 10;
  const volumeCuFt = Math.round(areaSqFt * heightFt);
  const lgrFactor = evaporationClass === '1' ? 100 : evaporationClass === '2' ? 50 : evaporationClass === '3' ? 40 : 60;
  const recommendedDehumUnits = Math.max(1, Math.ceil(volumeCuFt / (lgrFactor * 110)));
  const floorDivisor = evaporationClass === '1' ? 70 : 50;
  const recommendedAirMovers = Math.max(2, 1 + Math.ceil(areaSqFt / floorDivisor) + Math.floor(effectivePerimeterLf / 14));

  const handleSaveCurrentRoom = () => {
    const item: RoomIntakeItem = {
      id: activeRoomId || `room-${Date.now()}`,
      roomName,
      lengthFt,
      widthFt,
      heightFt,
      measuredSqFt,
      perimeterLf,
      spatialScanData: activeRoom?.spatialScanData,
      category,
      evaporationClass,
      affectedMaterials,
      affectedWme,
      dryStandardWme,
      notes,
      photo: image || undefined,
      recommendedDehumUnits,
      recommendedAirMovers,
    };

    saveRoomIntake(item);
    refreshList(item.id);
    setActionFeedback(`Saved "${roomName}" data (${areaSqFt} SF, ${effectivePerimeterLf} LF perimeter, ${recommendedAirMovers} air movers).`);
  };


  const handleAddNewRoom = () => {
    const newId = `room-${Date.now()}`;
    const nextName = COMMON_ROOM_NAMES.find(name => !rooms.some(r => r.roomName === name)) || `Room ${rooms.length + 1}`;
    const newItem: RoomIntakeItem = {
      id: newId,
      roomName: nextName,
      lengthFt: 14,
      widthFt: 12,
      heightFt: 8,
      category: '2',
      evaporationClass: '2',
      affectedMaterials: ['Gypsum Drywall Base', 'MDF Baseboards'],
      affectedWme: 32.0,
      dryStandardWme: 11.0,
      notes: '',
      recommendedDehumUnits: 1,
      recommendedAirMovers: 3,
    };

    saveRoomIntake(newItem);
    refreshList(newId);
  };

  const handleDeleteRoom = (id: string) => {
    deleteRoomIntake(id);
    refreshList();
    setActionFeedback('Room removed from emergency intake queue.');
  };

  const toggleMaterial = (mat: string) => {
    if (affectedMaterials.includes(mat)) {
      setAffectedMaterials(affectedMaterials.filter(m => m !== mat));
    } else {
      setAffectedMaterials([...affectedMaterials, mat]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = loadEvent => {
        const dataUrl = loadEvent.target?.result as string;
        const matches = dataUrl.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
          const img: ImageAttachment = {
            mimeType: matches[1],
            data: matches[2],
            previewUrl: dataUrl,
            fileName: file.name,
          };
          setImage(img);
          handleTriggerAiVision(img);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTriggerAiVision = async (attachedImg: ImageAttachment) => {
    if (isOffline) {
      setActionFeedback('Photo attached (AI Vision analysis will process when online).');
      return;
    }

    setAiAnalyzing(true);
    try {
      const result = await analyzeRoomDamage({
        roomName,
        fieldNotes: notes,
        image: attachedImg,
        standardConfig: config,
      });

      if (result.category) setCategory(result.category as any);
      if (result.evaporationClass) setEvaporationClass(result.evaporationClass as any);
      if (result.affectedMaterials && result.affectedMaterials.length > 0) {
        setAffectedMaterials(Array.from(new Set([...affectedMaterials, ...result.affectedMaterials])));
      }
      if (result.aiIdentifiedDamage) {
        setNotes(prev => (prev ? `${prev}\n[AI Damage Vision]: ${result.aiIdentifiedDamage}` : `[AI Damage Vision]: ${result.aiIdentifiedDamage}`));
      }
      setActionFeedback('AI Vision analyzed room photo: updated damage category and affected materials.');
    } catch {
      setActionFeedback('Could not connect to live vision model. Photo remains saved locally.');
    } finally {
      setAiAnalyzing(false);
    }
  };

  const generateCombinedSummary = () => {
    return rooms
      .map(
        r =>
          `[ROOM: ${r.roomName} (${r.lengthFt}'x${r.widthFt}'x${r.heightFt}', ${r.lengthFt * r.widthFt} SF / ${r.lengthFt * r.widthFt * r.heightFt} CF)]
- Category: Cat ${r.category} | Class: Class ${r.evaporationClass}
- Moisture Content: Affected ${r.affectedWme}% WME vs Dry Baseline Standard ${r.dryStandardWme}% WME
- Affected Materials: ${r.affectedMaterials.join(', ')}
- Equipment Sizing: ${r.recommendedDehumUnits} LGR Dehumidifiers & ${r.recommendedAirMovers} Axial Air Movers
${r.notes ? `- Notes: ${r.notes}` : ''}`
      )
      .join('\n\n');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* High-ROI Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded">
              High-ROI Feature #4
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-semibold text-slate-900">Rapid Multi-Room Emergency Field Intake</span>
          </div>
          <h2 className="text-lg md:text-xl font-bold text-slate-900 mt-1">
            Capture Room Damage, Pin Readings &amp; Equipment in Seconds
          </h2>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl">
            Designed for chaotic field environments. Tap to record dimensions, moisture saturation (% WME vs dry standard),
            attach job-site photos with AI vision detection, and immediately pipe all data into On-Site Quotes or Scope Translation.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onConvertToQuote && (
            <button
              type="button"
              onClick={() => {
                handleSaveCurrentRoom();
                onConvertToQuote();
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
            >
              <DollarSign className="w-4 h-4 text-emerald-300" />
              <span>Convert All to Homeowner Quote</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {actionFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{actionFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-xs font-bold text-emerald-800 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Left Room List & Right Room Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Room Intake List (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-600" />
                <span>Inspected Rooms ({rooms.length})</span>
              </span>
              <button
                type="button"
                onClick={handleAddNewRoom}
                className="text-xs font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Room</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {rooms.map(r => {
                const active = r.id === activeRoomId;
                const sqFt = r.measuredSqFt !== undefined && r.measuredSqFt > 0
                  ? Math.round(r.measuredSqFt * 10) / 10
                  : Math.round(r.lengthFt * r.widthFt * 10) / 10;
                return (
                  <div
                    key={r.id}
                    onClick={() => loadRoomToEditor(r)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs truncate">{r.roomName}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                          active ? 'bg-slate-800 text-amber-400' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        Cat {r.category} · Class {r.evaporationClass}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] mt-2 font-mono">
                      <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                        {sqFt} SF{r.perimeterLf ? ` · ${r.perimeterLf} LF` : ` · ${r.lengthFt}'x${r.widthFt}'`}
                      </span>

                      <span
                        className={
                          r.affectedWme >= 30
                            ? 'text-red-400 font-bold'
                            : r.affectedWme >= 17
                            ? 'text-amber-400 font-bold'
                            : 'text-emerald-400'
                        }
                      >
                        {r.affectedWme}% WME
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] mt-1 pt-1 border-t border-slate-200/20">
                      <span className={active ? 'text-slate-400' : 'text-slate-400'}>
                        {r.recommendedDehumUnits} LGR · {r.recommendedAirMovers} Fans
                      </span>
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleDeleteRoom(r.id);
                          }}
                          className={`p-0.5 hover:text-red-400 transition-colors ${active ? 'text-slate-400' : 'text-slate-300'}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Actions at bottom of list */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              {onSendToTranslator && (
                <button
                  type="button"
                  onClick={() => {
                    handleSaveCurrentRoom();
                    onSendToTranslator(generateCombinedSummary());
                  }}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Send Rooms to Scope Translator</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Room Editor & Measurement Controls (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] font-semibold text-slate-500 uppercase">Room Label</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={e => setRoomName(e.target.value)}
                  className="text-base font-bold text-slate-900 border-b border-slate-300 focus:outline-none focus:border-slate-900 pb-0.5 w-full mt-0.5"
                  placeholder="e.g., Master Bathroom Suite"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveCurrentRoom}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-amber-400" />
                  <span>Save Room Readings</span>
                </button>
              </div>
            </div>

            {/* Dimensions & S500 Psychrometric Equipment Math */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Chamber Dimensions &amp; ANSI/IICRC S500 Equipment Sizing
                  </span>
                  {(measuredSqFt !== undefined || perimeterLf !== undefined) && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                      AR Scan Applied
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {onOpenScanner && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSaveCurrentRoom();
                        onOpenScanner();
                      }}
                      className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
                      title="Launch WebXR / Computer Vision Room Scanner"
                    >
                      <Box className="w-3.5 h-3.5 text-amber-600" />
                      <span>Scan with AR Camera</span>
                    </button>
                  )}
                  <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {areaSqFt} SF · {effectivePerimeterLf} LF · {volumeCuFt} CF
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Length (ft)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    step="0.5"
                    value={lengthFt}
                    onChange={e => {
                      const val = Math.max(1, Number(e.target.value));
                      setLengthFt(val);
                      setMeasuredSqFt(undefined);
                      setPerimeterLf(undefined);
                    }}
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Width (ft)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    step="0.5"
                    value={widthFt}
                    onChange={e => {
                      const val = Math.max(1, Number(e.target.value));
                      setWidthFt(val);
                      setMeasuredSqFt(undefined);
                      setPerimeterLf(undefined);
                    }}
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Height (ft)</label>
                  <input
                    type="number"
                    min={4}
                    max={40}
                    step="0.5"
                    value={heightFt}
                    onChange={e => setHeightFt(Math.max(1, Number(e.target.value)))}
                    className="w-full text-xs font-mono p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-800 mb-1">Floor Area (SF)</label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    step="0.5"
                    value={areaSqFt}
                    onChange={e => setMeasuredSqFt(Math.max(1, Number(e.target.value)))}
                    className="w-full text-xs font-mono font-bold p-2.5 rounded-lg border border-amber-300 bg-amber-50/40 text-amber-950"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-sky-800 mb-1">Perimeter (LF)</label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    step="0.5"
                    value={effectivePerimeterLf}
                    onChange={e => setPerimeterLf(Math.max(1, Number(e.target.value)))}
                    className="w-full text-xs font-mono font-bold p-2.5 rounded-lg border border-sky-300 bg-sky-50/40 text-sky-950"
                  />
                </div>
              </div>

              {/* Real-Time S500 Math Badge */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex items-center gap-2 text-slate-700">
                  <Gauge className="w-4 h-4 text-amber-600" />
                  <span>S500 Calculation ({areaSqFt} SF / {effectivePerimeterLf} LF):</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900">{recommendedDehumUnits} LGR Dehumidifier(s)</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-bold text-slate-900">{recommendedAirMovers} Axial Air Movers</span>
                </div>
              </div>
            </div>

            {/* Moisture Meter Baseline vs Affected Comparison */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Moisture Meter Pin Readings (% WME)
                </span>
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                    affectedWme >= 30
                      ? 'bg-red-100 text-red-800'
                      : affectedWme >= 17
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {affectedWme >= 30 ? 'SATURATED / DELAMINATION RISK' : affectedWme >= 17 ? 'ELEVATED WICKING' : 'DRY STANDARD'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl">
                  <label className="block text-[11px] font-bold text-red-900 mb-1">Affected Area Reading (% WME)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={5}
                    max={99}
                    value={affectedWme}
                    onChange={e => setAffectedWme(Number(e.target.value))}
                    className="w-full text-lg font-bold font-mono p-2 bg-white rounded-lg border border-red-300 text-red-900"
                  />
                  <span className="text-[10px] text-red-700 mt-1 block">Pin probe reading at baseboard / subfloor</span>
                </div>

                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                  <label className="block text-[11px] font-bold text-emerald-900 mb-1">Unaffected Dry Baseline (% WME)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={5}
                    max={25}
                    value={dryStandardWme}
                    onChange={e => setDryStandardWme(Number(e.target.value))}
                    className="w-full text-lg font-bold font-mono p-2 bg-white rounded-lg border border-emerald-300 text-emerald-900"
                  />
                  <span className="text-[10px] text-emerald-700 mt-1 block">Control reading in dry unaffected room</span>
                </div>
              </div>
            </div>

            {/* Category & Class Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1.5">Water Contamination Category</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: '1', label: 'Cat 1 (Clean)' },
                    { id: '2', label: 'Cat 2 (Gray)' },
                    { id: '3', label: 'Cat 3 (Black)' },
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id as any)}
                      className={`py-2 px-1 rounded-lg font-bold text-center transition-colors ${
                        category === cat.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1.5">Evaporation Load Class</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {['1', '2', '3', '4'].map(cls => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setEvaporationClass(cls as any)}
                      className={`py-2 px-1 rounded-lg font-bold text-center transition-colors ${
                        evaporationClass === cls
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Class {cls}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Affected Materials Checklist */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Affected Materials in this Room
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_MATERIALS.map(mat => {
                  const selected = affectedMaterials.includes(mat);
                  return (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => toggleMaterial(mat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-amber-100 border border-amber-300 text-amber-900 font-semibold'
                          : 'bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {selected ? `✓ ${mat}` : mat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Photo Attachment & AI Vision */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Room Photo Evidence &amp; AI Vision Damage Detection
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Attach Room Photo</span>
                </button>
              </div>

              {image && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
                  <div className="relative">
                    <img
                      src={image.previewUrl}
                      alt="Room Evidence"
                      className="h-16 w-16 object-cover rounded-lg border border-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => setImage(null)}
                      className="absolute -top-1.5 -right-1.5 bg-white rounded-full p-0.5 border border-slate-300 text-slate-500 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 flex-1">
                    <div className="font-bold text-slate-900">Photo Attached: {image.fileName || 'Room Photo'}</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Visual evidence will be cited in insurance scope and on-site estimate.
                    </p>
                  </div>
                  {aiAnalyzing && (
                    <div className="flex items-center gap-1.5 text-xs text-amber-700 font-semibold">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Analyzing...</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Field Notes & Specific Observations */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Room Field Notes &amp; Moisture Observations
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Specific wicking height, mold odor, baseboard delamination, or customer observations..."
                className="w-full text-xs p-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-900 leading-relaxed font-mono"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
