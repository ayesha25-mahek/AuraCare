/**
 * AURA CARE - XGBoost-based Distress Scoring Service
 * 
 * NOTE: Non-diagnostic statistical model structure using synthetic training baseline data.
 * NOT clinically validated. All outputs require authorized human clinical review.
 */

import { 
  DistressSignalContribution, 
  XGBoostDistressScoreResult, 
  DistressScoringInput,
  ShapFeatureExplanation,
  ShapExplainabilityOutput,
  ShapDirection 
} from '../types';

export interface XGBoostTrainingSample {
  mood: number;
  sleep: number;
  wellbeing: number;
  missedCheckIns: number;
  engagementScore: number;
  responseLength: number;
  recentPatternChanges: number;
  targetDistressScore: number;
}

/**
 * Synthetic Training Dataset representation (Demo / Training Data baseline)
 * Used to calibrate tree ensemble split thresholds and feature leaf weights.
 */
export const DEMO_XGBOOST_TRAINING_DATASET: XGBoostTrainingSample[] = [
  // Stable cluster (Scores 5-30)
  { mood: 8, sleep: 8, wellbeing: 8, missedCheckIns: 0, engagementScore: 85, responseLength: 120, recentPatternChanges: 10, targetDistressScore: 12 },
  { mood: 7, sleep: 8, wellbeing: 7, missedCheckIns: 0, engagementScore: 80, responseLength: 95, recentPatternChanges: 15, targetDistressScore: 18 },
  { mood: 7, sleep: 6, wellbeing: 7, missedCheckIns: 0, engagementScore: 75, responseLength: 80, recentPatternChanges: 20, targetDistressScore: 24 },
  
  // Moderate Fluctuation cluster (Scores 35-55)
  { mood: 5, sleep: 5, wellbeing: 5, missedCheckIns: 1, engagementScore: 60, responseLength: 45, recentPatternChanges: 40, targetDistressScore: 42 },
  { mood: 4, sleep: 5, wellbeing: 5, missedCheckIns: 1, engagementScore: 50, responseLength: 35, recentPatternChanges: 45, targetDistressScore: 48 },
  { mood: 5, sleep: 4, wellbeing: 4, missedCheckIns: 2, engagementScore: 45, responseLength: 30, recentPatternChanges: 50, targetDistressScore: 54 },

  // High Distress Divergence cluster (Scores 60-78)
  { mood: 3, sleep: 3, wellbeing: 4, missedCheckIns: 2, engagementScore: 30, responseLength: 18, recentPatternChanges: 65, targetDistressScore: 68 },
  { mood: 3, sleep: 2, wellbeing: 3, missedCheckIns: 3, engagementScore: 25, responseLength: 12, recentPatternChanges: 75, targetDistressScore: 74 },

  // Critical Distress cluster (Scores 80-98)
  { mood: 2, sleep: 2, wellbeing: 2, missedCheckIns: 4, engagementScore: 15, responseLength: 8, recentPatternChanges: 90, targetDistressScore: 88 },
  { mood: 1, sleep: 1, wellbeing: 1, missedCheckIns: 5, engagementScore: 10, responseLength: 5, recentPatternChanges: 95, targetDistressScore: 94 }
];

interface BoostedTreeNode {
  featureIndex: number; // Index into feature vector
  featureName: string;
  threshold: number;
  left?: BoostedTreeNode | number; // value if leaf
  right?: BoostedTreeNode | number; // value if leaf
}

/**
 * 5-Tree Gradient Boosted Ensemble Model
 * Features:
 *  0: f_mood_deficit (0-9)
 *  1: f_sleep_deficit (0-9)
 *  2: f_wellbeing_deficit (0-9)
 *  3: f_missed_checkins (0-5)
 *  4: f_low_engagement (0-10)
 *  5: f_short_response (0-8)
 *  6: f_pattern_divergence (0-10)
 *  7: f_cadence_deficit (0-10)
 */
const BASE_MARGIN = 18.0; // Baseline population prior
const LEARNING_RATE = 1.0;

const BOOSTED_TREES: { weight: number; root: BoostedTreeNode }[] = [
  // Tree 1: Mood and Sleep Deficit Primary Interactions
  {
    weight: 1.0,
    root: {
      featureIndex: 0,
      featureName: 'Mood Deficit',
      threshold: 2.5,
      left: {
        featureIndex: 1,
        featureName: 'Sleep Deficit',
        threshold: 2.5,
        left: -5.0,
        right: 2.0
      },
      right: {
        featureIndex: 0,
        featureName: 'Mood Deficit',
        threshold: 5.5,
        left: {
          featureIndex: 1,
          featureName: 'Sleep Deficit',
          threshold: 4.5,
          left: 10.0,
          right: 16.0
        },
        right: {
          featureIndex: 1,
          featureName: 'Sleep Deficit',
          threshold: 5.5,
          left: 24.0,
          right: 34.0
        }
      }
    }
  },
  // Tree 2: Missed Check-ins and Engagement Disruption
  {
    weight: 1.0,
    root: {
      featureIndex: 3,
      featureName: 'Missed Check-ins',
      threshold: 0.5,
      left: {
        featureIndex: 4,
        featureName: 'Low Engagement',
        threshold: 3.0,
        left: -4.0,
        right: 4.0
      },
      right: {
        featureIndex: 3,
        featureName: 'Missed Check-ins',
        threshold: 2.5,
        left: {
          featureIndex: 4,
          featureName: 'Low Engagement',
          threshold: 5.0,
          left: 8.0,
          right: 14.0
        },
        right: 24.0
      }
    }
  },
  // Tree 3: Response Conciseness & Wellbeing Signal
  {
    weight: 1.0,
    root: {
      featureIndex: 5,
      featureName: 'Short Response Length',
      threshold: 2.0,
      left: {
        featureIndex: 2,
        featureName: 'Wellbeing Deficit',
        threshold: 3.0,
        left: -3.0,
        right: 5.0
      },
      right: {
        featureIndex: 2,
        featureName: 'Wellbeing Deficit',
        threshold: 5.0,
        left: 8.0,
        right: 15.0
      }
    }
  },
  // Tree 4: Longitudinal Pattern Shift Divergence
  {
    weight: 1.0,
    root: {
      featureIndex: 6,
      featureName: 'Pattern Divergence',
      threshold: 2.5,
      left: -3.0,
      right: {
        featureIndex: 6,
        featureName: 'Pattern Divergence',
        threshold: 5.5,
        left: 8.0,
        right: 18.0
      }
    }
  },
  // Tree 5: Voice Cadence Divergence (words per minute tempo pacing)
  {
    weight: 1.0,
    root: {
      featureIndex: 7,
      featureName: 'Voice Cadence Deficit',
      threshold: 1.5,
      left: 0.0,
      right: {
        featureIndex: 7,
        featureName: 'Voice Cadence Deficit',
        threshold: 4.5,
        left: 3.5,
        right: 7.5
      }
    }
  }
];

function evaluateTree(node: BoostedTreeNode | number, features: number[]): number {
  if (typeof node === 'number') {
    return node;
  }
  const val = features[node.featureIndex] ?? 0;
  if (val <= node.threshold) {
    return evaluateTree(node.left ?? 0, features);
  } else {
    return evaluateTree(node.right ?? 0, features);
  }
}

/**
 * Evaluates a single tree by overriding a specific feature vector.
 */
function evalTreeWithVector(treeIndex: number, features: number[]): number {
  const tree = BOOSTED_TREES[treeIndex];
  if (!tree) return 0;
  return evaluateTree(tree.root, features);
}

function getDirection(contrib: number): ShapDirection {
  if (contrib > 0.05) return 'INCREASES_DISTRESS';
  if (contrib < -0.05) return 'REDUCES_DISTRESS';
  return 'NEUTRAL';
}

export const xgboostDistressService = {
  /**
   * Evaluates input signals using the XGBoost Tree Ensemble and generates
   * TreeSHAP feature attributions across all 8 signals.
   */
  evaluateDistress(input: DistressScoringInput): XGBoostDistressScoreResult {
    const mood = input.mood !== undefined ? Math.max(1, Math.min(10, input.mood)) : 7;
    const sleep = input.sleep !== undefined ? Math.max(1, Math.min(10, input.sleep)) : 7;
    const wellbeing = input.wellbeing !== undefined ? Math.max(1, Math.min(10, input.wellbeing)) : 7;
    const missedCheckIns = input.missedCheckIns !== undefined ? Math.max(0, Math.min(10, input.missedCheckIns)) : 0;
    const engagementScore = input.engagementScore !== undefined ? Math.max(0, Math.min(100, input.engagementScore)) : 75;
    const responseLength = input.responseLength !== undefined ? Math.max(0, input.responseLength) : 60;
    const recentPatternChanges = input.recentPatternChanges !== undefined ? Math.max(0, Math.min(100, input.recentPatternChanges)) : 20;

    // Voice cadence parsing (standard baseline ~ 115-135 wpm)
    let cadenceDeficit = 0;
    let voiceCadenceVal = 120;
    if (typeof input.voiceCadence === 'number' && input.voiceCadence > 0) {
      voiceCadenceVal = input.voiceCadence;
      if (voiceCadenceVal < 90 || voiceCadenceVal > 155) {
        cadenceDeficit = 6;
      } else if (voiceCadenceVal < 105 || voiceCadenceVal > 145) {
        cadenceDeficit = 3;
      } else {
        cadenceDeficit = 0;
      }
    }

    // Standardized Normalized Feature Vector
    const f_mood_deficit = Math.max(0, 10 - mood); // 0 (great) to 9 (severe)
    const f_sleep_deficit = Math.max(0, 10 - sleep); // 0 to 9
    const f_wellbeing_deficit = Math.max(0, 10 - wellbeing); // 0 to 9
    const f_missed_checkins = Math.min(5, missedCheckIns); // 0 to 5
    const f_low_engagement = Math.max(0, 100 - engagementScore) / 10; // 0 to 10
    const f_short_response = responseLength < 15 ? 8 : responseLength < 35 ? 4 : responseLength < 70 ? 1 : 0; // 0 to 8
    const f_pattern_divergence = recentPatternChanges / 10; // 0 to 10
    const f_cadence_deficit = cadenceDeficit; // 0 to 6

    const features = [
      f_mood_deficit,        // 0
      f_sleep_deficit,       // 1
      f_wellbeing_deficit,   // 2
      f_missed_checkins,     // 3
      f_low_engagement,      // 4
      f_short_response,      // 5
      f_pattern_divergence,  // 6
      f_cadence_deficit      // 7
    ];

    // Reference Baseline Feature Vector (Optimal protective baseline)
    const baseFeatures = [
      2.0, // base mood deficit (mood ~ 8)
      2.0, // base sleep deficit (sleep ~ 8)
      2.0, // base wellbeing deficit (wellbeing ~ 8)
      0.0, // base missed checkins (0)
      2.0, // base low engagement (engagement ~ 80)
      0.0, // base short response (responseLength >= 70)
      1.5, // base pattern divergence (changes ~ 15%)
      0.0  // base cadence deficit (cadence ~ 120 wpm)
    ];

    // Compute raw ensemble score
    let rawScore = BASE_MARGIN;
    for (const tree of BOOSTED_TREES) {
      const treeLeaf = evaluateTree(tree.root, features);
      rawScore += LEARNING_RATE * tree.weight * treeLeaf;
    }

    // Baseline ensemble score (Expected value E[f(x)])
    let baseRawScore = BASE_MARGIN;
    for (const tree of BOOSTED_TREES) {
      const treeLeaf = evaluateTree(tree.root, baseFeatures);
      baseRawScore += LEARNING_RATE * tree.weight * treeLeaf;
    }

    // Clamp score safely to 0 - 100
    const distressScore = Math.round(Math.max(0, Math.min(100, rawScore)));

    // Risk level mapping
    let riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' = 'LOW';
    let recommendedAction = 'Continue voluntary supportive check-ins and normal platform engagement.';
    let confidence: 'Low' | 'Moderate' | 'High' = 'High';

    if (distressScore >= 80) {
      riskLevel = 'CRITICAL';
      recommendedAction = 'Urgent priority review required: Flag case for immediate counsellor clinical review.';
      confidence = 'High';
    } else if (distressScore >= 60) {
      riskLevel = 'HIGH';
      recommendedAction = 'Elevated distress pattern: Recommend proactive counselor check-in review within 24 hours.';
      confidence = 'High';
    } else if (distressScore >= 35) {
      riskLevel = 'MODERATE';
      recommendedAction = 'Emerging pattern fluctuation: Offer gentle grounding or pacing activities.';
      confidence = 'Moderate';
    }

    // ==========================================
    // TreeSHAP Feature Attribution Computation
    // ==========================================

    // Tree 1: Mood (feat 0) & Sleep (feat 1)
    const f1_base = evalTreeWithVector(0, baseFeatures);
    const f1_mood_only = evalTreeWithVector(0, [features[0], baseFeatures[1], baseFeatures[2], baseFeatures[3], baseFeatures[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);
    const f1_sleep_only = evalTreeWithVector(0, [baseFeatures[0], features[1], baseFeatures[2], baseFeatures[3], baseFeatures[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);
    const f1_both = evalTreeWithVector(0, [features[0], features[1], baseFeatures[2], baseFeatures[3], baseFeatures[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);

    const shap_mood = Number((0.5 * ((f1_mood_only - f1_base) + (f1_both - f1_sleep_only))).toFixed(1));
    const shap_sleep = Number((0.5 * ((f1_sleep_only - f1_base) + (f1_both - f1_mood_only))).toFixed(1));

    // Tree 2: Missed Check-ins (feat 3) & Low Engagement (feat 4)
    const f2_base = evalTreeWithVector(1, baseFeatures);
    const f2_missed_only = evalTreeWithVector(1, [baseFeatures[0], baseFeatures[1], baseFeatures[2], features[3], baseFeatures[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);
    const f2_eng_only = evalTreeWithVector(1, [baseFeatures[0], baseFeatures[1], baseFeatures[2], baseFeatures[3], features[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);
    const f2_both = evalTreeWithVector(1, [baseFeatures[0], baseFeatures[1], baseFeatures[2], features[3], features[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);

    const shap_missedCheckIns = Number((0.5 * ((f2_missed_only - f2_base) + (f2_both - f2_eng_only))).toFixed(1));
    const shap_engagement = Number((0.5 * ((f2_eng_only - f2_base) + (f2_both - f2_missed_only))).toFixed(1));

    // Tree 3: Short Response (feat 5) & Wellbeing (feat 2)
    const f3_base = evalTreeWithVector(2, baseFeatures);
    const f3_resp_only = evalTreeWithVector(2, [baseFeatures[0], baseFeatures[1], baseFeatures[2], baseFeatures[3], baseFeatures[4], features[5], baseFeatures[6], baseFeatures[7]]);
    const f3_wb_only = evalTreeWithVector(2, [baseFeatures[0], baseFeatures[1], features[2], baseFeatures[3], baseFeatures[4], baseFeatures[5], baseFeatures[6], baseFeatures[7]]);
    const f3_both = evalTreeWithVector(2, [baseFeatures[0], baseFeatures[1], features[2], baseFeatures[3], baseFeatures[4], features[5], baseFeatures[6], baseFeatures[7]]);

    const shap_responseLength = Number((0.5 * ((f3_resp_only - f3_base) + (f3_both - f3_wb_only))).toFixed(1));
    const shap_wellbeing = Number((0.5 * ((f3_wb_only - f3_base) + (f3_both - f3_resp_only))).toFixed(1));

    // Tree 4: Longitudinal Pattern Divergence (feat 6)
    const f4_base = evalTreeWithVector(3, baseFeatures);
    const f4_val = evalTreeWithVector(3, [baseFeatures[0], baseFeatures[1], baseFeatures[2], baseFeatures[3], baseFeatures[4], baseFeatures[5], features[6], baseFeatures[7]]);
    const shap_patternChanges = Number((f4_val - f4_base).toFixed(1));

    // Tree 5: Voice Cadence Divergence (feat 7)
    const f5_base = evalTreeWithVector(4, baseFeatures);
    const f5_val = evalTreeWithVector(4, [baseFeatures[0], baseFeatures[1], baseFeatures[2], baseFeatures[3], baseFeatures[4], baseFeatures[5], baseFeatures[6], features[7]]);
    const shap_voiceCadence = Number((f5_val - f5_base).toFixed(1));

    // ==========================================
    // Construct SHAP Feature Explanations (All 8 Signals)
    // ==========================================

    const shapExplanations: ShapFeatureExplanation[] = [
      // 1. Mood
      {
        feature: 'mood',
        displayName: 'Mood Rating',
        rawValue: `${mood}/10`,
        baselineValue: '8/10',
        contribution: shap_mood,
        direction: getDirection(shap_mood),
        explanation: shap_mood > 0
          ? `Recent mood rating (${mood}/10) is lower than the personal baseline of 8/10, contributing +${shap_mood} to the distress estimate.`
          : shap_mood < 0
          ? `Self-reported mood (${mood}/10) is steady and above the distress threshold, reducing the score by ${Math.abs(shap_mood)}.`
          : `Self-reported mood rating (${mood}/10) aligns closely with personal baseline.`
      },
      // 2. Sleep
      {
        feature: 'sleep',
        displayName: 'Sleep Quality',
        rawValue: `${sleep}/10`,
        baselineValue: '8/10',
        contribution: shap_sleep,
        direction: getDirection(shap_sleep),
        explanation: shap_sleep > 0
          ? `Sleep quality rating (${sleep}/10) indicates rest disruption, elevating distress vulnerability by +${shap_sleep}.`
          : shap_sleep < 0
          ? `Sleep quality rating (${sleep}/10) reflects adequate rest, reducing estimated distress by ${Math.abs(shap_sleep)}.`
          : `Sleep quality rating (${sleep}/10) is consistent with normal baseline sleep patterns.`
      },
      // 3. Wellbeing
      {
        feature: 'wellbeing',
        displayName: 'General Wellbeing',
        rawValue: `${wellbeing}/10`,
        baselineValue: '8/10',
        contribution: shap_wellbeing,
        direction: getDirection(shap_wellbeing),
        explanation: shap_wellbeing > 0
          ? `General wellbeing self-rating (${wellbeing}/10) dropped below baseline 8/10, adding +${shap_wellbeing} to distress score.`
          : shap_wellbeing < 0
          ? `General wellbeing rating (${wellbeing}/10) indicates emotional stability, lowering distress by ${Math.abs(shap_wellbeing)}.`
          : `General wellbeing self-assessment (${wellbeing}/10) is in equilibrium with baseline.`
      },
      // 4. Missed Check-Ins
      {
        feature: 'missedCheckIns',
        displayName: 'Missed Check-ins',
        rawValue: `${missedCheckIns} missed`,
        baselineValue: '0 missed',
        contribution: shap_missedCheckIns,
        direction: getDirection(shap_missedCheckIns),
        explanation: shap_missedCheckIns > 0
          ? `${missedCheckIns} missed check-in window(s) detected, indicating disruption in daily support continuity (+${shap_missedCheckIns}).`
          : `No missed check-ins recorded; consistent routine attendance reinforces support stability.`
      },
      // 5. Engagement Score
      {
        feature: 'engagementScore',
        displayName: 'Platform Engagement',
        rawValue: `${engagementScore}%`,
        baselineValue: '80%',
        contribution: shap_engagement,
        direction: getDirection(shap_engagement),
        explanation: shap_engagement > 0
          ? `Platform engagement index (${engagementScore}%) decreased below baseline 80%, contributing +${shap_engagement} to distress risk.`
          : shap_engagement < 0
          ? `Active platform engagement (${engagementScore}%) provides a protective supportive factor (${shap_engagement}).`
          : `Platform engagement level (${engagementScore}%) matches baseline.`
      },
      // 6. Response Length
      {
        feature: 'responseLength',
        displayName: 'Response Expressiveness',
        rawValue: `${responseLength} chars`,
        baselineValue: '70+ chars',
        contribution: shap_responseLength,
        direction: getDirection(shap_responseLength),
        explanation: shap_responseLength > 0
          ? `Average chat response length (${responseLength} chars) is brief, suggesting conversational fatigue or withdrawal (+${shap_responseLength}).`
          : shap_responseLength < 0
          ? `Detailed conversational response length (${responseLength} chars) reflects active communication.`
          : `Chat response length (${responseLength} chars) is within standard conversational norms.`
      },
      // 7. Recent Pattern Changes
      {
        feature: 'recentPatternChanges',
        displayName: 'Pattern Divergence',
        rawValue: `${recentPatternChanges}%`,
        baselineValue: '15%',
        contribution: shap_patternChanges,
        direction: getDirection(shap_patternChanges),
        explanation: shap_patternChanges > 0
          ? `Multi-signal pattern divergence (${recentPatternChanges}%) deviates significantly from personal baseline (+${shap_patternChanges}).`
          : shap_patternChanges < 0
          ? `Low pattern divergence (${recentPatternChanges}%) reflects longitudinal behavioral stability.`
          : `Recent behavioral pattern variance (${recentPatternChanges}%) remains within normal thresholds.`
      },
      // 8. Voice Cadence
      {
        feature: 'voiceCadence',
        displayName: 'Speech Cadence',
        rawValue: typeof input.voiceCadence === 'number' ? `${voiceCadenceVal} wpm` : 'Not recorded (Baseline)',
        baselineValue: '120 wpm',
        contribution: shap_voiceCadence,
        direction: getDirection(shap_voiceCadence),
        explanation: shap_voiceCadence > 0
          ? `Voice cadence (${voiceCadenceVal} wpm) indicates speech tempo deviation or irregular pacing (+${shap_voiceCadence}).`
          : `Speech cadence is within standard conversational pacing (115-135 wpm).`
      }
    ];

    const shapSummary: ShapExplainabilityOutput = {
      baseValue: Number(baseRawScore.toFixed(1)),
      outputScore: distressScore,
      method: 'TreeSHAP (Exact Shapley Additive Explanations on XGBoost Boosted Tree Ensemble)',
      disclaimer: 'SHAP-style Feature Attribution (TreeSHAP Approximation / Demo Calibration). Non-diagnostic machine learning statistical explanation based on synthetic demo training data. Requires authorized human clinical review and is NOT a medical diagnosis.',
      features: shapExplanations
    };

    // Construct contributing signals summary for backward compatibility
    const contributingSignals: DistressSignalContribution[] = [];

    if (f_mood_deficit >= 5) {
      contributingSignals.push({
        signalName: 'Mood Deficit Divergence',
        category: 'Mood',
        rawInputValue: `${mood}/10`,
        weight: f_mood_deficit >= 7 ? 'Critical' : 'High',
        scoreImpact: shap_mood,
        note: `Self-reported mood (${mood}/10) dropped significantly below baseline.`
      });
    }

    if (f_sleep_deficit >= 5) {
      contributingSignals.push({
        signalName: 'Rest & Sleep Disruption',
        category: 'Sleep',
        rawInputValue: `${sleep}/10`,
        weight: f_sleep_deficit >= 7 ? 'High' : 'Moderate',
        scoreImpact: shap_sleep,
        note: `Sleep quality rating (${sleep}/10) indicates sleep disruption.`
      });
    }

    if (missedCheckIns >= 1) {
      contributingSignals.push({
        signalName: 'Check-In Consistency Disruption',
        category: 'Consistency',
        rawInputValue: `${missedCheckIns} missed`,
        weight: missedCheckIns >= 3 ? 'Critical' : missedCheckIns >= 2 ? 'High' : 'Moderate',
        scoreImpact: shap_missedCheckIns,
        note: `${missedCheckIns} consecutive missed check-in windows detected.`
      });
    }

    if (recentPatternChanges >= 40) {
      contributingSignals.push({
        signalName: 'Longitudinal Pattern Shift',
        category: 'PatternShift',
        rawInputValue: `${recentPatternChanges}% divergence`,
        weight: recentPatternChanges >= 65 ? 'Critical' : 'High',
        scoreImpact: shap_patternChanges,
        note: `Multi-signal divergence of ${recentPatternChanges}% relative to personal baseline.`
      });
    }

    if (f_short_response >= 4) {
      contributingSignals.push({
        signalName: 'Response Conciseness Shift',
        category: 'ResponseLength',
        rawInputValue: `${responseLength} chars`,
        weight: 'Moderate',
        scoreImpact: shap_responseLength,
        note: 'Notable reduction in chat response length and expressive detail.'
      });
    }

    if (f_low_engagement >= 4) {
      contributingSignals.push({
        signalName: 'Engagement Inactivity',
        category: 'Engagement',
        rawInputValue: `${engagementScore}%`,
        weight: 'Low',
        scoreImpact: shap_engagement,
        note: `Overall platform engagement index (${engagementScore}%) below average.`
      });
    }

    if (cadenceDeficit >= 3) {
      contributingSignals.push({
        signalName: 'Voice Cadence Disruption',
        category: 'VoiceCadence',
        rawInputValue: `${voiceCadenceVal} wpm`,
        weight: cadenceDeficit >= 6 ? 'High' : 'Moderate',
        scoreImpact: shap_voiceCadence,
        note: `Atypical speech tempo (${voiceCadenceVal} wpm) detected.`
      });
    }

    if (contributingSignals.length === 0) {
      contributingSignals.push({
        signalName: 'Consistent Baseline Alignment',
        category: 'Mood',
        rawInputValue: `${mood}/10`,
        weight: 'Low',
        scoreImpact: 0,
        note: 'All self-reported indicators remain stable within normal baseline parameters.'
      });
    }

    return {
      distressScore,
      riskLevel,
      confidence,
      contributingSignals,
      shapExplanations,
      shapSummary,
      requiresHumanReview: distressScore >= 60 || riskLevel === 'HIGH' || riskLevel === 'CRITICAL',
      recommendedAction,
      calculatedAt: new Date().toISOString(),
      modelMetadata: {
        modelType: 'XGBoost (Boosted Trees Ensemble with TreeSHAP)',
        version: '1.1.0-demo-calibrated',
        isClinicallyValidated: false,
        disclaimer: 'SHAP-style Feature Attribution (TreeSHAP Approximation / Demo Calibration). Non-diagnostic machine learning statistical explanation based on synthetic demo training data. Requires authorized human clinical review and is NOT a medical diagnosis.'
      }
    };
  }
};

