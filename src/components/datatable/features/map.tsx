import type { JSX } from 'react';
/**
 * astro/src/pages/docs/custom/datatable/features/map.tsx
 * Geographic view of data. Not yet implemented.
 * Sister function to data table (reliant on the same data sourcing) but seperate (not a configuration of the controls).
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// api
import { get, resolve } from '../core/utils.js';
import { cn } from '@terra-symposium/styling/ui';
import { useEffect, useMemo, useState, memo } from 'react';
// style
import 'leaflet/dist/leaflet.css';
// types
import type { DataRecord, SchemaAttribute } from '../core/types.js';
import type { LatLngExpression, DivIcon } from 'leaflet';
import type * as Leaflet from 'leaflet';
import type * as ReactLeaflet from 'react-leaflet';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/** Represents a mapped coordinate extracted from a data record. */
interface MapPoint {
  id: string;
  pos: LatLngExpression;
  data: DataRecord;
}

/** Bundled Leaflet libraries loaded dynamically on the client. */
interface MapLibs {
  L: typeof Leaflet;
  RL: typeof ReactLeaflet;
}

/*//////////////////////////////////////////////////
CONSTANTS
//////////////////////////////////////////////////*/

// Adjust this value to shift the markers up (negative) or down (positive) in pixels.
// Since "Too High" means the graphic is above the point, we move the graphic DOWN.
// Moving the graphic DOWN means moving the anchor point UP (negative Y offset).
const VERTICAL_OFFSET = -15;
const MARKER_SIZE = 12;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Memoized layer that renders map markers with popups.
 *
 * @param props - Marker rendering configuration.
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
    schema: SchemaAttribute[];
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
                  {resolve(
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

/**
 * Renders the interactive Leaflet map with derived markers and popups.
 *
 * @param props - Map configuration containing data, schema, styling, and library references.
 * @returns Map container element.
 */
function MapImplementation({
  data,
  schema,
  className,
  libs,
}: {
  data: DataRecord[];
  schema: SchemaAttribute[];
  className?: string;
  libs: MapLibs;
}): JSX.Element {
  const { L, RL } = libs;
  // use Marker instead of CircleMarker to enable pixel-anchoring
  const { MapContainer, TileLayer, Marker, Popup, useMap } = RL;

  /**
   * Synchronises the map viewport with the provided bounds.
   *
   * @param param0 - Bounds derived from rendered points.
   * @returns Null render placeholder.
   */
  const Controller = ({ bounds }: { bounds: [number, number][] }) => {
    const map = useMap();
    useEffect(() => {
      if (bounds.length) map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50], maxZoom: 14 });
    }, [bounds, map]);
    return null;
  };

  /**
   * Observes container resizes to keep Leaflet tiles aligned.
   *
   * @returns Null render placeholder.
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

  // CONFIG
  const [latField, lonField, titleField] = useMemo(() => {
    const find = (rx: RegExp) => schema.find((s) => rx.test(s.name.split('.').pop() || ''))?.name;
    return [
      find(/^lat(itude)?$/i),
      find(/^lon(gitude|g)?$/i),
      schema.find((s) => s.name.toLowerCase() === 'name')?.name || schema[0]?.name,
    ];
  }, [schema]);

  // POINTS
  const points = useMemo<MapPoint[]>(() => {
    if (!latField || !lonField) return [];
    // discard records with unusable coordinates so the map only plots actionable markers
    return data
      .map((record): MapPoint | null => {
        const [lat, lon] = [Number(get(record, latField)), Number(get(record, lonField))];
        if (isNaN(lat) || isNaN(lon) || (lat === 0 && lon === 0)) return null;
        return { id: record._id, pos: [lat, lon] as [number, number], data: record };
      })
      .filter((p): p is MapPoint => p !== null);
  }, [data, latField, lonField]);

  // BOUNDS
  const bounds = useMemo(() => points.map((p) => p.pos as [number, number]), [points]);

  // CUSTOM ICON
  // Use primary colors and strict styles for the custom marker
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
 * @param props - Data set, schema definition, and optional className.
 * @returns Interactive map or loading placeholder.
 */
export function DataMap(props: {
  data: DataRecord[];
  schema: SchemaAttribute[];
  className?: string;
}): JSX.Element {
  // STATES
  const [libs, setLibs] = useState<MapLibs | null>(null);

  // IMPORTS
  useEffect(() => {
    // dynamically import Leaflet only on the client
    void Promise.all([import('leaflet'), import('react-leaflet')]).then(([L, RL]) =>
      setLibs({ L, RL }),
    );
  }, []);

  // RENDER
  // fall back to a skeleton container until the client-only libraries resolve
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
