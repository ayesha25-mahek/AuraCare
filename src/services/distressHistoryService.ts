import { supabase } from '../lib/supabase';
import { 
  XGBoostDistressScoreResult, 
  DistressEvaluationRecord, 
  DistressEvaluationSource, 
  DistressTrendAnalysis, 
  DistressTrend 
} from '../types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// In-memory persistent session store for demo cases and offline fallback
const localEvaluationHistoryStore = new Map<string, DistressEvaluationRecord[]>();

export const distressHistoryService = {
  /**
   * Persists a completed XGBoost distress evaluation.
   * Strict privacy: Stores ONLY numerical scores, categorical risk, and SHAP feature attributions.
   * NEVER stores raw chat messages, private notes, or API keys.
   */
  async saveDistressEvaluation(params: {
    userId: string;
    result: XGBoostDistressScoreResult;
    source?: DistressEvaluationSource;
    evaluatedAt?: string;
  }): Promise<{ success: boolean; record?: DistressEvaluationRecord; error?: string }> {
    const { userId, result, source = 'check_in', evaluatedAt = new Date().toISOString() } = params;

    const record: DistressEvaluationRecord = {
      id: `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      distressScore: result.distressScore,
      riskLevel: result.riskLevel,
      requiresHumanReview: result.requiresHumanReview,
      evaluationSource: source,
      shapExplanations: result.shapExplanations || [],
      contributingSignals: result.contributingSignals || [],
      shapSummary: result.shapSummary,
      modelVersion: result.modelMetadata.version || '1.1.0-demo-calibrated',
      isClinicallyValidated: result.modelMetadata.isClinicallyValidated || false,
      evaluatedAt,
      createdAt: new Date().toISOString()
    };

    // Always update local session store first
    const existing = localEvaluationHistoryStore.get(userId) || [];
    localEvaluationHistoryStore.set(userId, [record, ...existing]);

    // If valid Supabase UUID, persist to database
    if (UUID_PATTERN.test(userId)) {
      try {
        const payload = {
          user_id: userId,
          distress_score: result.distressScore,
          risk_level: result.riskLevel,
          requires_human_review: result.requiresHumanReview,
          evaluation_source: source,
          shap_explanations: result.shapExplanations || [],
          contributing_signals: result.contributingSignals || [],
          shap_summary: result.shapSummary || null,
          model_version: result.modelMetadata.version || '1.1.0-demo-calibrated',
          is_clinically_validated: false,
          evaluated_at: evaluatedAt
        };

        const { data, error } = await supabase
          .from('distress_evaluation_history')
          .insert(payload)
          .select('id')
          .single();

        if (error) {
          console.warn('[DISTRESS HISTORY] Supabase persistence notice:', error.message);
        } else if (data?.id) {
          record.id = data.id;
        }
      } catch (err: any) {
        console.warn('[DISTRESS HISTORY] Non-fatal persistence fallback:', err?.message || err);
      }
    }

    return { success: true, record };
  },

  /**
   * Retrieves longitudinal distress evaluation history for a victim/user.
   */
  async getDistressEvaluationHistory(userId: string, limit: number = 20): Promise<DistressEvaluationRecord[]> {
    const localRecords = localEvaluationHistoryStore.get(userId) || [];

    if (UUID_PATTERN.test(userId)) {
      try {
        const { data, error } = await supabase
          .from('distress_evaluation_history')
          .select('*')
          .eq('user_id', userId)
          .order('evaluated_at', { ascending: false })
          .limit(limit);

        if (!error && Array.isArray(data) && data.length > 0) {
          const dbRecords: DistressEvaluationRecord[] = data.map((row: any) => ({
            id: row.id,
            userId: row.user_id,
            distressScore: row.distress_score,
            riskLevel: row.risk_level,
            requiresHumanReview: row.requires_human_review,
            evaluationSource: row.evaluation_source,
            shapExplanations: Array.isArray(row.shap_explanations) ? row.shap_explanations : [],
            contributingSignals: Array.isArray(row.contributing_signals) ? row.contributing_signals : [],
            shapSummary: row.shap_summary || undefined,
            modelVersion: row.model_version,
            isClinicallyValidated: row.is_clinically_validated,
            evaluatedAt: row.evaluated_at,
            createdAt: row.created_at
          }));

          // Merge DB records and local session records, deduplicating by ID
          const combined = [...dbRecords];
          for (const lr of localRecords) {
            if (!combined.some(r => r.id === lr.id)) {
              combined.push(lr);
            }
          }
          return combined.sort((a, b) => new Date(b.evaluatedAt).getTime() - new Date(a.evaluatedAt).getTime()).slice(0, limit);
        }
      } catch (err) {
        console.warn('[DISTRESS HISTORY] Query notice, using local session records:', err);
      }
    }

    return localRecords.slice(0, limit);
  },

  /**
   * Computes longitudinal trend and delta comparisons based strictly on stored history.
   * Trend classification:
   * - IMPROVING: score decreased by 5+ points (distress reduction)
   * - INCREASING_DISTRESS: score increased by 5+ points (distress elevation)
   * - STABLE: score change within ±4 points (normal baseline fluctuation)
   */
  calculateDistressTrend(
    history: DistressEvaluationRecord[],
    currentResult?: XGBoostDistressScoreResult
  ): DistressTrendAnalysis {
    if (history.length === 0 && !currentResult) {
      return {
        currentScore: 0,
        previousScore: null,
        scoreChange: null,
        trend: 'STABLE',
        lastEvaluatedAt: new Date().toISOString(),
        historyCount: 0,
        riskHistory: []
      };
    }

    let records = [...history].sort((a, b) => new Date(b.evaluatedAt).getTime() - new Date(a.evaluatedAt).getTime());

    // If currentResult provided and not already in history, prepend it
    if (currentResult) {
      const topRecord = records[0];
      if (!topRecord || topRecord.distressScore !== currentResult.distressScore || (Date.now() - new Date(topRecord.evaluatedAt).getTime() > 60000)) {
        // Prepend current evaluated score as active point
        records = [
          {
            id: 'current-live',
            userId: 'current',
            distressScore: currentResult.distressScore,
            riskLevel: currentResult.riskLevel,
            requiresHumanReview: currentResult.requiresHumanReview,
            evaluationSource: 'xgboost_service',
            shapExplanations: currentResult.shapExplanations,
            contributingSignals: currentResult.contributingSignals,
            modelVersion: currentResult.modelMetadata.version,
            isClinicallyValidated: false,
            evaluatedAt: currentResult.calculatedAt || new Date().toISOString(),
            createdAt: new Date().toISOString()
          },
          ...records
        ];
      }
    }

    const currentRecord = records[0];
    const previousRecord = records[1];

    const currentScore = currentRecord ? currentRecord.distressScore : 0;
    const previousScore = previousRecord ? previousRecord.distressScore : null;
    const scoreChange = previousScore !== null ? currentScore - previousScore : null;

    let trend: DistressTrend = 'STABLE';
    if (scoreChange !== null) {
      if (scoreChange <= -5) {
        trend = 'IMPROVING';
      } else if (scoreChange >= 5) {
        trend = 'INCREASING_DISTRESS';
      } else {
        trend = 'STABLE';
      }
    }

    const riskHistory = records.slice(0, 5).map(r => ({
      distressScore: r.distressScore,
      riskLevel: r.riskLevel,
      evaluatedAt: r.evaluatedAt
    }));

    return {
      currentScore,
      previousScore,
      scoreChange,
      trend,
      lastEvaluatedAt: currentRecord ? currentRecord.evaluatedAt : new Date().toISOString(),
      historyCount: records.length,
      riskHistory
    };
  },

  /**
   * Initializes baseline history for demo cases so counselor dashboard has historical context.
   */
  seedDemoCaseHistory(caseId: string, baseScores: number[]): void {
    if (localEvaluationHistoryStore.has(caseId) && (localEvaluationHistoryStore.get(caseId) || []).length > 0) {
      return;
    }
    const history: DistressEvaluationRecord[] = baseScores.map((score, i) => {
      const daysAgo = baseScores.length - i;
      const evaluatedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
      const riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' = 
        score >= 80 ? 'CRITICAL' : score >= 60 ? 'HIGH' : score >= 35 ? 'MODERATE' : 'LOW';
      return {
        id: `demo-hist-${caseId}-${i}`,
        userId: caseId,
        distressScore: score,
        riskLevel,
        requiresHumanReview: score >= 60,
        evaluationSource: 'check_in',
        shapExplanations: [],
        contributingSignals: [],
        modelVersion: '1.1.0-demo-calibrated',
        isClinicallyValidated: false,
        evaluatedAt,
        createdAt: evaluatedAt
      };
    });
    localEvaluationHistoryStore.set(caseId, history.reverse());
  }
};
