/**
 * src/components/datatable/features/map.tsx
 * Renders schema-backed records on an interactive map.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { get, res } from '../core/utils.js';
import { cn } from '@terra-symposium/styling/ui';
import { memo, useEffect, useMemo, useState } from 'react';
import 'leaflet/dist/leaflet.css';

// TYPES
import type { JSX } from 'react';
import type { DataRecord, SchemaAttr } from '../core/types.js';
import type { LatLngExpression, DivIcon } from 'leaflet';
import type * as Leaflet from 'leaflet';
import type * as ReactLeaflet from 'react-leaflet';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Identifies a record and its map position after valid coordinates are resolved.
 */
interface MapPoint {
  id: string;
  pos: LatLngExpression;
  data: DataRecord;
}

/**
 * Leaflet modules loaded on demand after the browser mounts the map.
 */
interface MapLibs {
  L: typeof Leaflet;
  RL: typeof ReactLeaflet;
}





/*//////////////////////////////////////////////////
CONSTANTS
//////////////////////////////////////////////////*/

// MARKER GEOMETRY
// Offset the icon anchor to align the visible marker with its coordinate.

// hygiene-ignore single-use -- Keep the marker offset named because it aligns the custom map icon with its anchor.
const VERTICAL_OFFSET = -15;
const MARKER_SIZE = 12;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Keep the memoized marker layer as a stable component boundary for map updates.
/**
 * Memoized layer that renders map markers with popups.
 *
 * @param props - Marker rendering configuration.
 *
 * @returns Fragment containing marker elements.
 */
const MarkerLayer = memo(
  ({
    points,
    icon,
    schema,
    titleField,
    Marker,
    Popup,
  }: {
    points: MapPoint[];
    icon: DivIcon;
    schema: SchemaAttr[];
    titleField?: string | undefined;
    Marker: typeof ReactLeaflet.Marker;
    Popup: typeof ReactLeaflet.Popup;
  }) => {
    return (
      <>
        {points.map((p) => (
          <Marker key={p.id} position={p.pos} icon={icon}>
            <Popup className="font-sans text-xs">
              <div className="flex flex-col gap-1">
                <span className="font-semibold">
                  {res(
                    get(p.data, titleField || ''),
                    schema.find((s) => s.name === titleField),
                  )}
                </span>
                <span className="text-primary-11 opacity-80">
                  {get(p.data, 'Location.City') as string},{' '}
                  {get(p.data, 'Location.State') as string}
                </span>
              </div>
            </Popup>
          </Marker>
        ))}
      </>
    );
  },
);

// hygiene-ignore single-use -- Keep the map implementation named as the lazy loaded map component.
/**
 * Renders the interactive Leaflet map with derived markers and popups.
 *
 * @param data - Records with coordinates to display.
 * @param schema - Field metadata used to locate coordinates and titles.
 * @param className - Optional layout classes applied to the map.
 * @param libs - Loaded Leaflet modules used to construct the map.
 *
 * @returns Map container element.
 */
function MapImplementation({
  data,
  schema,
  className,
  libs,
}: {
  data: DataRecord[];
  schema: SchemaAttr[];
  className?: string;
  libs: MapLibs;
}): JSX.Element {
  const { L, RL } = libs;

  // Use Marker to support the pixel-based anchor offset.

  const { MapContainer, TileLayer, Marker, Popup, useMap } = RL;

  // hygiene-ignore single-use -- Keep map synchronization in a component so the map hook runs within React.
  /**
   * Synchronises the map viewport with the provided bounds.
   *
   * @param bounds - Coordinates used to fit the map viewport.
   *
   * @returns Null render placeholder.
   */
  const Controller = ({ bounds }: { bounds: [number, number][] }) => {
    const map = useMap();
    useEffect(() => {
      if (bounds.length) map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50], maxZoom: 14 });
    }, [bounds, map]);
    return null;
  };

  // hygiene-ignore single-use -- Keep resize observation in a component so the map hook and cleanup retain their lifecycle.
  /**
   * Observes container resizes to keep Leaflet tiles aligned.
   *
   * @returns Null render placeholder while the map owns its rendered output.
   */
  const Resizer = () => {
    const map = useMap();
    useEffect(() => {
      const observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(map.getContainer());
      return () => observer.disconnect();
    }, [map]);
    return null;
  };

  // FIELD RESOLUTION
  const [latField, lonField, titleField] = useMemo(() => {
    const find = (rx: RegExp) => schema.find((s) => rx.test(s.name.split('.').pop() || ''))?.name;
    return [
      find(/^lat(itude)?$/i),
      find(/^lon(gitude|g)?$/i),
      schema.find((s) => s.name.toLowerCase() === 'name')?.name || schema[0]?.name,
    ];
  }, [schema]);

  // VALID MAP POINTS
  const points = useMemo<MapPoint[]>(() => {
    if (!latField || !lonField) return [];

    // Exclude invalid coordinates and the Leaflet origin placeholder.

    return data
      .map((r): MapPoint | null => {
        const [lat, lon] = [Number(get(r, latField)), Number(get(r, lonField))];
        if (isNaN(lat) || isNaN(lon) || (lat === 0 && lon === 0)) return null;
        return { id: r._id, pos: [lat, lon] as [number, number], data: r };
      })
      .filter((p): p is MapPoint => p !== null);
  }, [data, latField, lonField]);

  // VIEWPORT BOUNDS
  // hygiene-ignore single-use -- Memoize bounds so Leaflet does not refit on unrelated table renders.
  const bounds = useMemo(() => points.map((p) => p.pos as [number, number]), [points]);

  // MARKER ICON
  // Keep the marker within the Docs palette and disable Leaflet's default spacing.

  // hygiene-ignore single-use -- Memoize the Leaflet icon to preserve its identity between renders.
  const icon = useMemo(() => {
    return L.divIcon({
      className:
        'bg-primary-9 border-2 border-white rounded-full shadow-sm box-border duration-0 !transition-none !m-0 !p-0',
      iconSize: [MARKER_SIZE, MARKER_SIZE],
      iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2 + VERTICAL_OFFSET],
      popupAnchor: [0, -MARKER_SIZE / 2],
    });
  }, [L]);

  if (!points.length)
    return (
      <div
        className={cn(
          'flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-primary-6 bg-primary-2 text-primary-10',
          className,
        )}
      >
        No coordinates found
      </div>
    );

  return (
    <>
      <style>{`
				.leaflet-pane img,
				.leaflet-pane svg,
				.leaflet-tile,
				.leaflet-marker-icon,
				.leaflet-marker-shadow {
					max-width: none !important;
					max-height: none !important;
					transition: none !important;
				}
			`}</style>

      <MapContainer
        center={[-25.2744, 133.7751]}
        zoom={4}
        scrollWheelZoom={true}
        className={cn(
          'z-0 size-full min-h-[50vh]',
          'relative flex-1 overflow-hidden rounded-md border border-primary-6',
          className,
        )}
        attributionControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution="&copy; OpenStreetMap &copy; CARTO"
        />
        <Controller bounds={bounds} />
        <Resizer />
        <MarkerLayer
          points={points}
          icon={icon}
          schema={schema}
          titleField={titleField}
          Marker={Marker}
          Popup={Popup}
        />
      </MapContainer>
    </>
  );
}

/**
 * Public-facing wrapper that lazy-loads Leaflet libraries before rendering the map.
 *
 * @param props - Records, schema metadata, and optional map container classes.
 *
 * @returns Interactive map or loading placeholder.
 */
export function DataMap(props: {
  data: DataRecord[];
  schema: SchemaAttr[];
  className?: string;
}): JSX.Element {
  // LOAD MAP LIBRARIES
  const [libs, setLibs] = useState<MapLibs | null>(null);

  // Load Leaflet only in the browser because it depends on DOM APIs.

  useEffect(() => {
    void Promise.all([import('leaflet'), import('react-leaflet')]).then(([L, RL]) =>
      setLibs({ L, RL }),
    );
  }, []);

  // RENDER
  // Reserve the map area until its browser-only dependencies are ready.

  return libs ? (
    <MapImplementation {...props} libs={libs} />
  ) : (
    <div
      className={cn(
        'flex flex-1 animate-pulse flex-col items-center justify-center rounded-md border border-primary-6 bg-primary-2',
        props.className,
      )}
    />
  );
}
