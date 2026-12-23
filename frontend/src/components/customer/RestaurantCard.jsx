import { Link } from 'react-router-dom';
import { Clock, MapPin, Star, UtensilsCrossed } from 'lucide-react';
import { estimateEtaMins } from '../../utils/geo';

export default function RestaurantCard({ restaurant }) {
  const {
    _id,
    name,
    description,
    cuisines = [],
    address,
    image,
    prepTimeMins = 30,
    isOpen = true,
    avgRating = 0,
    totalReviews = 0,
    distanceKm = null,
  } = restaurant;

  const hasDistance = typeof distanceKm === 'number' && Number.isFinite(distanceKm);
  const travelMins = hasDistance ? estimateEtaMins(distanceKm) : 0;
  const displayMins = prepTimeMins + travelMins;

  return (
    <Link
      to={`/restaurants/${_id}`}
      className="group bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md hover:border-orange-200 transition-all flex flex-col"
    >
      <div className="relative h-44 bg-gray-100 overflow-hidden">
        {image ? (
          <img
            src={image}
            alt={name}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
              !isOpen ? 'grayscale opacity-75' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-orange-50 text-orange-400">
            <UtensilsCrossed className="w-10 h-10" />
          </div>
        )}

        <span
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm ${
            isOpen ? 'bg-green-600 text-white' : 'bg-gray-800/85 text-gray-100'
          }`}
        >
          {isOpen ? 'Open' : 'Closed'}
        </span>

        <span
          title={
            hasDistance
              ? `${prepTimeMins} min prep + ~${travelMins} min delivery`
              : `Est. prep time: ${prepTimeMins} mins`
          }
          className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-gray-800 shadow-sm"
        >
          <Clock className="w-3.5 h-3.5 text-orange-500" />
          {displayMins} mins
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-gray-900 text-base leading-snug group-hover:text-orange-600 transition-colors line-clamp-1">
              {name}
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-green-50 text-green-700 text-xs font-semibold shrink-0">
              <Star className="w-3.5 h-3.5 fill-green-600 text-green-600" />
              {avgRating > 0 ? avgRating.toFixed(1) : 'New'}
              {totalReviews > 0 && (
                <span className="text-green-600/80 font-normal">({totalReviews})</span>
              )}
            </span>
          </div>

          {cuisines.length > 0 && (
            <p className="text-xs text-gray-500 mt-1 line-clamp-1">{cuisines.join(' • ')}</p>
          )}

          {description && (
            <p className="text-sm text-gray-600 mt-2 line-clamp-2">{description}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-gray-500 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="truncate">{address}</span>
          </div>
          {hasDistance && (
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 font-semibold text-[11px] tabular-nums">
              {distanceKm.toFixed(1)} km
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
