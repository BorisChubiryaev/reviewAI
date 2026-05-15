import { useState } from 'react';
import { Problem, CRITICALITY_CONFIG, Criticality } from '@/types';

interface KanbanBoardProps {
  problems: Problem[];
}

function ProblemCard({ problem }: { problem: Problem }) {
  const [expanded, setExpanded] = useState(false);
  const config = CRITICALITY_CONFIG[problem.criticality];

  return (
    <div
      className={`rounded-xl border ${config.borderColor} ${config.bgColor} p-4 hover:shadow-md transition-all cursor-default`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${config.badgeColor}`}>
          {config.emoji} {config.label}
        </span>
        <span className="flex items-center gap-1 text-xs font-medium text-gray-500 bg-white/60 px-2 py-0.5 rounded-full">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
          </svg>
          ×{problem.mentionCount}
        </span>
      </div>

      <h4 className="text-sm font-semibold text-gray-800 mb-1">{problem.title}</h4>
      <p className="text-xs text-gray-600 leading-relaxed mb-3">{problem.description}</p>

      {problem.exampleReviews.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
          >
            <svg
              className={`w-3 h-3 transition-transform ${expanded ? 'rotate-90' : ''}`}
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
            Примеры ({problem.exampleReviews.length})
          </button>

          {expanded && (
            <div className="mt-2 space-y-2">
              {problem.exampleReviews.map((review, idx) => (
                <div key={idx} className="bg-white/70 rounded-lg p-2.5 border border-gray-100">
                  <p className="text-xs text-gray-600 italic leading-relaxed">
                    «{review.length > 200 ? review.slice(0, 200) + '...' : review}»
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function KanbanBoard({ problems }: KanbanBoardProps) {
  const columns: Criticality[] = ['critical', 'high', 'medium', 'low'];

  const problemsByColumn = columns.map((criticality) => ({
    criticality,
    config: CRITICALITY_CONFIG[criticality],
    problems: problems
      .filter((p) => p.criticality === criticality)
      .sort((a, b) => b.mentionCount - a.mentionCount),
  }));

  const totalMentions = problems.reduce((sum, p) => sum + p.mentionCount, 0);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-700">Найдено проблем:</span>
            <span className="text-lg font-bold text-indigo-600">{problems.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-700">Всего упоминаний:</span>
            <span className="text-lg font-bold text-gray-800">{totalMentions}</span>
          </div>
          <div className="flex-1" />
          <div className="flex gap-3">
            {columns.map((col) => {
              const config = CRITICALITY_CONFIG[col];
              const count = problems.filter((p) => p.criticality === col).length;
              return (
                <span key={col} className={`text-xs px-2.5 py-1 rounded-full font-medium ${config.badgeColor}`}>
                  {config.emoji} {config.label}: {count}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Kanban columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {problemsByColumn.map(({ criticality, config, problems: columnProblems }) => (
          <div key={criticality} className="flex flex-col">
            {/* Column header */}
            <div className={`${config.headerBg} rounded-t-xl px-4 py-3 flex items-center justify-between`}>
              <div className="flex items-center gap-2">
                <span className="text-lg">{config.icon}</span>
                <span className="text-white font-semibold text-sm">{config.label}</span>
              </div>
              <span className="bg-white/20 text-white text-xs font-medium px-2 py-0.5 rounded-full">
                {columnProblems.length}
              </span>
            </div>

            {/* Column body */}
            <div className="bg-gray-50/50 rounded-b-xl border border-t-0 border-gray-100 p-3 space-y-3 flex-1 min-h-[200px]">
              {columnProblems.length === 0 ? (
                <div className="flex items-center justify-center h-full text-gray-300 text-xs py-8">
                  Проблем не обнаружено
                </div>
              ) : (
                columnProblems.map((problem) => (
                  <ProblemCard key={problem.id} problem={problem} />
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
