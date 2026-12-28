'use client';
// @path frontend/src/app/(dashboard)/map/page.tsx
// @owner frontend
// @responsibility Câmeras no mapa, com estado e atalho para o vídeo
import 'leaflet/dist/leaflet.css';
import type { LayerGroup, Map as LeafletMap, Marker } from 'leaflet';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CameraPanel } from '@/components/features/cameras/CameraPanel';
import { STATUS } from '@/components/features/cameras/StatusBadge';
import { FullPage, LoadError, PageHeader } from '@/components/ui/Page';
import { useCameras } from '@/lib/hooks/useCameras';
import { toast } from '@/stores/toast.store';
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
  const pins = useRef(new Map<string, Marker>());
  const [selected, setSelected] = useState<string | null>(null);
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
    pins.current.clear();
    points.forEach(([id, name, status, lat, lng]) => {
      const icon = L.divIcon({
        className: '',
        html: `<span class="block h-4 w-4 rounded-full border-2 border-card ring-2 ${status === 'OFFLINE' ? 'bg-danger ring-danger/40' : status === 'ONLINE' ? 'bg-success ring-success/40' : 'bg-warning ring-warning/40'}"></span>`,
        iconSize: [16, 16],
      });
      const pin = L.marker([lat, lng], { icon, title: `${name}, ${STATUS[status].label}` })
        .bindPopup(popup({ name, status }, () => router.push(`/cameras/${id}`)))
        .on('popupopen', () => setSelected(id))
        .on('popupclose', () => setSelected((current) => (current === id ? null : current)))
        .addTo(markers);
      pins.current.set(id, pin);
    });
    if (points.length && !centered.current) {
      centered.current = true;
      map.map.fitBounds(L.latLngBounds(points.map((p) => [p[3], p[4]])), { padding: [60, 60], maxZoom: 17 });
    }
  }, [map, signature, router]);

  const show = (camera: Camera) => {
    const pin = pins.current.get(camera.id);
    if (!pin) return toast('alert', `${camera.name} ainda não tem posição no mapa`, `/cameras/${camera.id}`);
    map?.map.setView(pin.getLatLng(), Math.max(map.map.getZoom(), 17));
    pin.openPopup();
  };

  return (
    <FullPage>
      <PageHeader title="Mapa" slim />
      {isError && !cameras && <LoadError what="as câmeras" onRetry={refetch} />}
      <div className="flex min-h-0 flex-1">
        <div ref={containerRef} className="h-[calc(100dvh-13rem)] min-w-0 flex-1 overflow-hidden rounded-lg border lg:h-auto lg:rounded-none lg:border-0" />
        <CameraPanel cameras={cameras ?? []} selected={selected} onSelect={show} className="hidden lg:flex" />
      </div>
    </FullPage>
  );
}
