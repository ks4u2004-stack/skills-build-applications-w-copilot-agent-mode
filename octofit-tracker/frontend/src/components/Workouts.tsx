import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Suggestion = { title: string; reason: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ suggestions: Suggestion[] }>(`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`)
      .then((data) => setSuggestions(data.suggestions))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Unknown error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <CapabilityCard
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      loading={loading}
      error={error}
      emptyText="No workout suggestions found."
      isEmpty={suggestions.length === 0}
    >
      <ul className="list-group">
        {suggestions.map((suggestion) => (
          <li className="list-group-item" key={suggestion.title}>
            <strong>{suggestion.title}</strong>
            {suggestion.reason && <div>{suggestion.reason}</div>}
          </li>
        ))}
      </ul>
    </CapabilityCard>
  );
}
