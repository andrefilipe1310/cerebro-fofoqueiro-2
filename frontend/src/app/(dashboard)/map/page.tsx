'use client';
// @path frontend/src/app/(dashboard)/map/page.tsx
// @owner frontend
// @responsibility Câmeras no mapa, com estado e atalho para o vídeo
import 'leaflet/dist/leaflet.css';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { STATUS, StatusDot } from '@/components/features/cameras/StatusBadge';
import { LoadError, PageHeader } from '@/components/ui/Page';
import { useCameras } from '@/lib/hooks/useCameras';
import type { Camera, CameraStatus } from '@/types';

const BRAZIL: [number, number] = [-15.78, -47.93];

const hasPlace = (c: Camera): c is Camera & { lat: number; lng: number } => c.lat != null && c.lng != null;

/** Montado nó a nó: o nome da câmera é texto livre e, como HTML, poderia executar código de outra pessoa. */
function popup(camera: Pick<Camera, 'name' | 'status'>, open: () => void): HTMLElement {
  const root = document.createElement('div');
  const name = document.createElement('p');
  name.className = '!m-0 text-sm font-medium';
  name.textContent = camera.name;
  const status = document.createElement('p');
  status.className = `!m-0 !mt-1 text-sm ${STATUS[camera.status].text}`;
  status.textContent = STATUS[camera.status].label;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mt-2 rounded text-sm font-medium text-primary-text underline underline-offset-4';
  button.textContent = 'Abrir ao vivo';
  button.onclick = open;
  root.append(name, status, button);
  return root;
}

export default function MapPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<{ L: typeof import('leaflet'); map: LeafletMap; markers: LayerGroup } | null>(null);
  const centered = useRef(false);
  const { data: cameras, isError, refetch } = useCameras();

  useEffect(() => {
    let cancelled = false;
    let instance: LeafletMap | undefined;
    import('leaflet').then(({ default: L }) => {
      if (cancelled || !containerRef.current) return;
      instance = L.map(containerRef.current).setView(BRAZIL, 4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(instance);
      setMap({ L, map: instance, markers: L.layerGroup().addTo(instance) });
    });
    return () => {
      cancelled = true;
      centered.current = false;
      instance?.remove();
      setMap(null);
    };
  }, []);

  // Só refaz os pontos quando algo visível neles muda; senão, cada atualização fecharia o balão aberto
  const placed = cameras?.filter(hasPlace) ?? [];
  const signature = JSON.stringify(placed.map((c) => [c.id, c.name, c.status, c.lat, c.lng]));

  useEffect(() => {
    if (!map) return;
    const { L, markers } = map;
    const points: [string, string, CameraStatus, number, number][] = JSON.parse(signature);
    markers.clearLayers();
    points.forEach(([id, name, status, lat, lng]) => {
      const icon = L.divIcon({
        className: '',
        html: `<span class="block h-4 w-4 rounded-full border-2 border-background ring-2 ${status === 'OFFLINE' ? 'bg-danger ring-danger/40' : status === 'ONLINE' ? 'bg-success ring-success/40' : 'bg-muted-foreground ring-muted-foreground/40'}"></span>`,
        iconSize: [16, 16],
      });
      L.marker([lat, lng], { icon, alt: `${name}, ${STATUS[status].label}` })
        .bindPopup(popup({ name, status }, () => router.push(`/cameras/${id}`)))
        .addTo(markers);
    });
    if (points.length && !centered.current) {
      centered.current = true;
      map.map.fitBounds(L.latLngBounds(points.map((p) => [p[3], p[4]])), { padding: [60, 60], maxZoom: 17 });
    }
  }, [map, signature, router]);

  const unplaced = cameras?.filter((c) => !hasPlace(c)) ?? [];

  return (
    <>
      <PageHeader title="Mapa">
        <p className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          {(['ONLINE', 'OFFLINE', 'UNKNOWN'] as const).map((status) => (
            <span key={status} className="flex items-center gap-2"><StatusDot status={status} /> {STATUS[status].label}</span>
          ))}
        </p>
      </PageHeader>
      {isError && <LoadError what="as câmeras" onRetry={refetch} />}
      <div ref={containerRef} className="h-[60dvh] min-h-80 w-full overflow-hidden rounded-lg border lg:h-[calc(100dvh-14rem)]" />
      {unplaced.length > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          Sem posição no mapa:{' '}
          {unplaced.map((c, i) => <span key={c.id}>{i > 0 && ', '}<Link href={`/cameras/${c.id}`} className="text-foreground underline-offset-4 hover:underline">{c.name}</Link></span>)}. Edite a câmera para informar.
        </p>
      )}
    </>
  );
}
