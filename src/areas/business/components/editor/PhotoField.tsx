'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Camera, ImagePlus, SquarePen, Trash2 } from 'lucide-react';
import { PhotoCropDialog, type CropState, type Stroke } from './PhotoCropDialog';
import { backgroundRemovalDevice, removeBackground, type Device, type RemovalStatus } from './removeBackground';
import { createClient } from '@/shared/supabase/client';
import { newDishPhotoPath, type DishPhoto } from '../../data/dishPhotoModel';
import { saveDishPhoto } from '../../data/saveDishPhotoAction';
import ui from '../dashboard/Dashboard.module.css';
import styles from './Editor.module.css';

interface Photo {
  /** Original-Datei, aus der immer neu zugeschnitten wird */
  source: string;
  file: File;
  /** Freigestellte Fassung (PNG), einmal berechnet und dann wiederverwendet */
  cutout: string | null;
  useCutout: boolean;
  /** Radierer- und Pinselstriche, bleiben beim erneuten Bearbeiten erhalten */
  strokes: Stroke[];
  /** Angezeigtes Bild: zugeschnitten oder (noch) das Original */
  preview: string;
  crop: CropState | null;
  /** PNG, WebP, GIF und SVG können transparent sein – Transparenz beim Zuschneiden erhalten */
  transparent: boolean;
}

const NO_STROKES: Stroke[] = [];
const TRANSPARENT_TYPES = ['image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif'];

/**
 * Foto-Auswahl mit Zuschneiden und Löschen.
 * Mit `dish` (Gericht hat eine Zeile in dishes) wird das zugeschnittene Foto direkt in den Bucket
 * dish-photos hochgeladen und am Gericht gespeichert; Löschen entfernt es dort wieder.
 * Ohne `dish` (neues Gericht, Basis) bleibt das Bild wie bisher nur im Browser.
 */
export function PhotoField({ caption, dish }: { caption: string; dish?: DishPhoto | null }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  // Bereits gespeichertes Foto (signierte Adresse), solange kein neues gewählt wurde
  const [stored, setStored] = useState<string | null>(dish?.url ?? null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cropping, setCropping] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);
  const [removal, setRemoval] = useState<RemovalStatus | null>(null);
  const [removalError, setRemovalError] = useState<string | null>(null);
  // Grafikkarte, Prozessor oder gar nicht (null): bestimmt Modell und Hinweis im Dialog
  const [removalDevice, setRemovalDevice] = useState<Device | null>(null);
  useEffect(() => { backgroundRemovalDevice().then(setRemovalDevice); }, []);

  // Beim Verlassen der Seite die blob:-Adressen freigeben
  const latest = useRef(photo);
  useEffect(() => { latest.current = photo; }, [photo]);
  useEffect(() => () => release(latest.current), []);

  function release(entry: Photo | null) {
    if (!entry) return;
    URL.revokeObjectURL(entry.source);
    if (entry.cutout) URL.revokeObjectURL(entry.cutout);
    if (entry.preview !== entry.source) URL.revokeObjectURL(entry.preview);
  }

  function choose(file: File) {
    if (!file.type.startsWith('image/')) {
      setDropError('Bitte eine Bilddatei verwenden, z. B. JPG oder PNG.');
      return;
    }
    setDropError(null);
    setRemovalError(null);
    release(photo);
    const url = URL.createObjectURL(file);
    setPhoto({
      source: url, file, cutout: null, useCutout: false, strokes: NO_STROKES, preview: url, crop: null,
      transparent: TRANSPARENT_TYPES.includes(file.type),
    });
    setCropping(true);
  }

  // Läuft im Web Worker; das Ergebnis gehört nur zum Foto, für das es gestartet wurde
  async function createCutout() {
    if (!photo || photo.cutout || removal || !removalDevice) return;
    const { file } = photo;
    setRemovalError(null);
    setRemoval({ phase: 'loading', device: removalDevice, progress: null });
    try {
      const url = URL.createObjectURL(await removeBackground(file, removalDevice, setRemoval));
      setPhoto(current => {
        if (current?.file !== file) { URL.revokeObjectURL(url); return current; }
        return { ...current, cutout: url };
      });
    } catch (error) {
      console.error(error);
      setRemovalError('Der Hintergrund konnte nicht entfernt werden. Bitte später erneut versuchen.');
    } finally {
      setRemoval(null);
    }
  }

  // Drag-and-drop auf das ganze Fenster: Zähler, weil dragenter/dragleave für jedes Kind-Element feuern
  const chooseRef = useRef(choose);
  const croppingRef = useRef(cropping);
  const hasPhotoRef = useRef(photo !== null || stored !== null);
  useEffect(() => { chooseRef.current = choose; croppingRef.current = cropping; hasPhotoRef.current = photo !== null || stored !== null; });

  // Strg+V / ⌘V fügt ein Bild aus der Zwischenablage ein, aber nur solange noch keins da ist:
  // ein vorhandenes Foto soll nicht versehentlich überschrieben werden
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (hasPhotoRef.current || croppingRef.current) return;
      // In Textfeldern bleibt Einfügen normales Texteinfügen
      const target = event.target as HTMLElement | null;
      if (target?.closest('input:not([type=file]), textarea, select, [contenteditable]:not([contenteditable=false])')) return;
      const file = [...(event.clipboardData?.files ?? [])].find(entry => entry.type.startsWith('image/'));
      if (!file) return;
      event.preventDefault();
      chooseRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
    const reset = () => { depth = 0; setDragging(false); };
    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event) || croppingRef.current) return;
      event.preventDefault();
      depth += 1;
      setDragging(true);
    };
    const onOver = (event: DragEvent) => {
      if (!hasFiles(event) || croppingRef.current) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };
    const onLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event) || croppingRef.current) return;
      event.preventDefault();
      reset();
      const file = event.dataTransfer?.files[0];
      if (file) chooseRef.current(file);
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('dragend', reset);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('dragend', reset);
    };
  }, []);

  // Zugeschnittenes Foto hochladen und am Gericht speichern. Das alte Foto löscht der Server.
  async function upload(blob: Blob) {
    if (!dish) return;
    const path = newDishPhotoPath(dish.restaurantId, dish.dishId, blob.type, crypto.randomUUID());
    if (!path) { setSaveError('Dieses Bildformat kann nicht gespeichert werden. Bitte ein JPG oder PNG verwenden.'); return; }
    setBusy(true);
    setSaveError(null);
    try {
      // Direkt aus dem Browser: Server Actions nehmen nur kleine Anfragen an.
      // Größe (5 MB) und Format prüft der Bucket zusätzlich selbst.
      const uploaded = await createClient().storage.from('dish-photos')
        .upload(path, blob, { contentType: blob.type, upsert: false });
      if (uploaded.error) { setSaveError('Das Foto konnte nicht hochgeladen werden. Bitte versuche es erneut.'); return; }
      const result = await saveDishPhoto({ dishId: dish.dishId, path });
      if (result.status === 'error') { setSaveError(result.message); return; }
      setStored(null);
    } catch {
      setSaveError('Das Foto konnte nicht gespeichert werden. Bitte versuche es erneut.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (dish && (stored || photo)) {
      setBusy(true);
      setSaveError(null);
      try {
        const result = await saveDishPhoto({ dishId: dish.dishId, path: null });
        if (result.status === 'error') { setSaveError(result.message); return; }
      } catch {
        setSaveError('Das Foto konnte nicht gelöscht werden. Bitte versuche es erneut.');
        return;
      } finally {
        setBusy(false);
      }
    }
    release(photo);
    setPhoto(null);
    setStored(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  return (
    <div className={styles.photoWrap}>
      {dragging && (
        <div className={styles.dropOverlay} aria-hidden="true">
          <div className={styles.dropCard}>
            <ImagePlus size={36} strokeWidth={1.75} />
            <strong>Foto hier ablegen</strong>
            <span>{photo || stored ? 'Ersetzt das aktuelle Foto' : 'Irgendwo im Fenster loslassen'}</span>
          </div>
        </div>
      )}
      <div className={styles.photoFrame} data-dragging={dragging}>
        {photo ? (
          // Klick aufs Foto öffnet die Bearbeitung, nicht nur der kleine Stift-Knopf
          <button className={styles.photo} type="button" data-filled="true" onClick={() => setCropping(true)}>
            {/* Bewusst <img>: lokale blob:-Vorschau, dafür passt next/image nicht */}
            <img src={photo.preview} alt="" />
            <span className={ui.visuallyHidden}>Foto bearbeiten</span>
          </button>
        ) : stored ? (
          // Gespeichertes Foto: Klick wählt ein neues Bild, das es ersetzt
          <label className={styles.photo} htmlFor={id} data-filled="true">
            {/* Bewusst <img>: signierte, kurz gültige Adresse, die next/image nicht zwischenspeichern soll */}
            <img src={stored} alt="" />
            <span className={ui.visuallyHidden}>Foto ersetzen</span>
          </label>
        ) : (
          <label className={styles.photo} htmlFor={id} data-filled="false">
            <Camera aria-hidden="true" size={28} strokeWidth={1.75} />
            <span>{dragging ? 'Hier ablegen' : 'Foto hinzufügen'}</span>
            {!dragging && <span className={styles.photoHint}>oder ins Fenster ziehen</span>}
          </label>
        )}
        {(photo || stored) && (
          <div className={styles.photoActions}>
            {photo ? (
              <button className={`${ui.iconButton} ${ui.iconButtonSmall}`} type="button" aria-label="Foto bearbeiten" title="Bearbeiten" disabled={busy} onClick={() => setCropping(true)}>
                <SquarePen aria-hidden="true" size={16} />
              </button>
            ) : (
              <button className={`${ui.iconButton} ${ui.iconButtonSmall}`} type="button" aria-label="Foto ersetzen" title="Ersetzen" disabled={busy} onClick={() => inputRef.current?.click()}>
                <ImagePlus aria-hidden="true" size={16} />
              </button>
            )}
            <button className={`${ui.iconButton} ${ui.iconButtonSmall}`} type="button" aria-label="Foto löschen" title="Löschen" disabled={busy} onClick={remove}>
              <Trash2 aria-hidden="true" size={16} />
            </button>
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        id={id}
        className={styles.fileInput}
        type="file"
        accept="image/*"
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) choose(file);
        }}
      />
      <p className={styles.photoCaption} aria-live="polite">{busy ? 'Foto wird gespeichert …' : caption}</p>
      {dropError && <p className={styles.photoError} role="alert">{dropError}</p>}
      {saveError && <p className={styles.photoError} role="alert">{saveError}</p>}

      <PhotoCropDialog
        open={cropping && photo !== null}
        src={photo?.source ?? null}
        initial={photo?.crop ?? null}
        transparent={photo?.transparent ?? false}
        cutout={photo?.cutout ?? null}
        initialUseCutout={photo?.useCutout ?? false}
        initialStrokes={photo?.strokes ?? NO_STROKES}
        removalDevice={removalDevice}
        removal={removal}
        removalError={removalError}
        onRemoveBackground={createCutout}
        onApply={({ url, blob, crop, useCutout, strokes }) => {
          setPhoto(current => {
            if (!current) { URL.revokeObjectURL(url); return current; }
            if (current.preview !== current.source) URL.revokeObjectURL(current.preview);
            return { ...current, preview: url, crop, useCutout, strokes };
          });
          setCropping(false);
          void upload(blob);
        }}
        onClose={() => {
          setCropping(false);
          // Gespeichert wird erst der Zuschnitt: ein neu gewähltes, nie übernommenes Bild verwerfen,
          // statt eine Vorschau zu zeigen, die nicht gespeichert ist
          if (dish && photo && photo.crop === null) {
            release(photo);
            setPhoto(null);
            if (inputRef.current) inputRef.current.value = '';
          }
        }}
      />
    </div>
  );
}
