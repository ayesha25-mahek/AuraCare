import { SupportActivity, ActivityFeedback, SuggestedActivity, SupportActivityType } from '../types';
import { SUPPORT_ACTIVITIES } from '../data/mockData';

// Evaluates whether an activity suggestion is appropriate and picks the best matching activity
export class SupportActivityRecommendationService {
  /**
   * Checks if user input suggests feeling overwhelmed, withdrawn, or wanting distraction
   */
  public static shouldSuggestActivity(userMessage: string): boolean {
    if (!userMessage) return false;
    const lower = userMessage.toLowerCase().trim();

    // High risk checks - emergency takes absolute precedence, NO game distraction!
    const isEmergency = 
      lower.includes('harm myself') || 
      lower.includes('kill myself') || 
      lower.includes('suicide') || 
      lower.includes('end my life') || 
      lower.includes('in danger');
    
    if (isEmergency) return false;

    // Overwhelmed or sensory overload indicators
    const overwhelmedPhrases = [
      'overwhelmed',
      'too much',
      'racing thoughts',
      'cant focus',
      "can't focus",
      'mind is racing',
      'head is spinning',
      'feel anxious',
      'panicking',
      'panic',
      'so stressed',
      'distracted',
      'scattered'
    ];

    // Withdrawn / reluctant to talk indicators
    const reluctantPhrases = [
      "don't feel like talking",
      "dont feel like talking",
      "don't want to talk",
      "dont want to talk",
      "tired of talking",
      "leave me alone",
      "quiet right now",
      "no words",
      "hard to explain"
    ];

    // Explicit requests for games, distraction, or focus exercises
    const explicitActivityPhrases = [
      'memory game',
      'memory match',
      'distraction',
      'short game',
      'puzzle',
      'take my mind off',
      'something to do',
      'focus activity',
      'coloring',
      'breathe'
    ];

    const matchesOverwhelmed = overwhelmedPhrases.some(p => lower.includes(p));
    const matchesReluctant = reluctantPhrases.some(p => lower.includes(p));
    const matchesExplicit = explicitActivityPhrases.some(p => lower.includes(p));

    return matchesOverwhelmed || matchesReluctant || matchesExplicit;
  }

  /**
   * Selects an activity based on recent feedback preferences and context
   */
  public static getRecommendedActivity(
    userMessage: string,
    feedbackHistory: ActivityFeedback[] = [],
    availableActivities: SupportActivity[] = SUPPORT_ACTIVITIES
  ): SuggestedActivity | null {
    if (!this.shouldSuggestActivity(userMessage)) {
      return null;
    }

    const lower = userMessage.toLowerCase();

    // Specific user requests
    if (lower.includes('color') || lower.includes('draw')) {
      const act = availableActivities.find(a => a.type === 'color_focus');
      if (act) return this.formatSuggestion(act, 'A gentle visual activity to quiet the mind');
    }

    if (lower.includes('breathe') || lower.includes('breath')) {
      const act = availableActivities.find(a => a.type === 'breathing');
      if (act) return this.formatSuggestion(act, 'A 3-minute paced breathing rhythm');
    }

    if (lower.includes('ground') || lower.includes('5-4-3-2-1')) {
      const act = availableActivities.find(a => a.type === 'grounding');
      if (act) return this.formatSuggestion(act, 'Sensory anchors in your safe surroundings');
    }

    // Identify user's past feedback preferences
    const helpfulActivityIds = new Set<string>();
    const unhelpfulActivityIds = new Set<string>();

    feedbackHistory.forEach(fb => {
      if (fb.helpful === 'yes') {
        helpfulActivityIds.add(fb.activityId);
      } else if (fb.helpful === 'no') {
        unhelpfulActivityIds.add(fb.activityId);
      }
    });

    // Priority pool: Memory & Diversion activities
    const diversionPool: SupportActivityType[] = [
      'memory_match',
      'remember_sequence',
      'remember_objects',
      'simple_pattern',
      'word_memory',
      'simple_puzzle',
      'color_focus'
    ];

    // Filter candidate activities
    const candidates = availableActivities.filter(a => diversionPool.includes(a.type));

    // 1. First priority: Candidates previously marked helpful and NOT recently marked unhelpful
    const userFavorites = candidates.filter(
      a => helpfulActivityIds.has(a.id) && !unhelpfulActivityIds.has(a.id)
    );

    if (userFavorites.length > 0) {
      const chosen = userFavorites[0];
      return this.formatSuggestion(
        chosen,
        `A familiar activity you previously found calming (${chosen.durationMinutes} mins)`
      );
    }

    // 2. Second priority: Easy starters like Memory Match or Remember Sequence
    const preferredStarters = candidates.filter(
      a => (a.type === 'memory_match' || a.type === 'remember_sequence' || a.type === 'remember_objects') &&
           !unhelpfulActivityIds.has(a.id)
    );

    if (preferredStarters.length > 0) {
      const chosen = preferredStarters[0];
      return this.formatSuggestion(
        chosen,
        'A light 2-minute distraction activity to help shift focus'
      );
    }

    // 3. Any available diversion candidate not marked unhelpful
    const remaining = candidates.filter(a => !unhelpfulActivityIds.has(a.id));
    if (remaining.length > 0) {
      return this.formatSuggestion(remaining[0], 'A gentle focus activity without any pressure');
    }

    // Fallback to Memory Match
    const fallback = availableActivities.find(a => a.type === 'memory_match') || availableActivities[0];
    return this.formatSuggestion(fallback, 'A short, gentle distraction activity');
  }

  private static formatSuggestion(activity: SupportActivity, reason: string): SuggestedActivity {
    return {
      id: activity.id,
      type: activity.type,
      title: activity.title,
      reason,
      durationMinutes: activity.durationMinutes,
      promptText: `Would you like to try ${activity.title} (${activity.durationMinutes} mins) to take your mind off things? Or we can keep talking—your choice.`
    };
  }
}
