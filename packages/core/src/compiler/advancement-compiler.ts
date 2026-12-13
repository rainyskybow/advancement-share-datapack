/**
 * 共通プロジェクトスキーマのオリジナル進捗定義を、
 * Minecraft Java Edition 1.21.6 - 26.4 各世代仕様に厳密準拠した Advancement JSON へ変換するコンパイラ。
 */

import { getVersionProfile } from '../catalog/versions.js';
import type { PredicateGeneration } from '../catalog/versions.js';
import type {
  ConditionTemplate,
  CustomAdvancementNode,
  CustomTab,
  SupportedMinecraftVersion,
} from '../schema/types.js';

/** コンパイル済み単一 Criterion オブジェクト */
export interface CompiledCriterion {
  trigger: string;
  conditions?: Record<string, unknown>;
}

/** コンパイル済み Advancement JSON オブジェクト */
export interface CompiledAdvancementJson {
  parent?: string;
  display: {
    icon: { id: string };
    title: { text: string };
    description: { text: string };
    background?: string;
    frame: 'task' | 'goal' | 'challenge';
    show_toast: boolean;
    announce_to_chat: boolean;
    hidden: boolean;
  };
  criteria: Record<string, CompiledCriterion>;
  requirements?: string[][];
  rewards?: {
    experience?: number;
    function?: string;
  };
}

/**
 * エンティティ種別判定 Predicate をバージョン世代（v1_21 / v26_2 / v26_3）に応じて生成します。
 */
function buildEntityTypePredicate(entityId: string, generation: PredicateGeneration): unknown {
  if (generation === 'v1_21') {
    return [
      {
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: {
          type: entityId,
        },
      },
    ];
  }
  if (generation === 'v26_2') {
    return [
      {
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: {
          'minecraft:entity_type': entityId,
        },
      },
    ];
  }
  // v26_3 (26.3 / 26.4): 配列廃止・typeキー・名前空間付き predicate キー
  return {
    type: 'minecraft:entity_properties',
    entity: 'this',
    predicate: {
      'minecraft:entity_type': entityId,
    },
  };
}

/**
 * バイオーム訪問判定 Predicate をバージョン世代に応じて生成します。
 */
function buildBiomeLocationPredicate(biomeId: string, generation: PredicateGeneration): unknown {
  if (generation === 'v1_21') {
    return [
      {
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: {
          location: {
            biomes: biomeId,
          },
        },
      },
    ];
  }
  if (generation === 'v26_2') {
    return [
      {
        condition: 'minecraft:entity_properties',
        entity: 'this',
        predicate: {
          'minecraft:location': {
            biomes: biomeId,
          },
        },
      },
    ];
  }
  // v26_3 (26.3 / 26.4): location_check 単一オブジェクト
  return {
    type: 'minecraft:location_check',
    predicate: {
      biomes: biomeId,
    },
  };
}

/**
 * ブロック設置判定 Predicate をバージョン世代およびタグ有無に応じて生成します。
 */
function buildPlacedBlockPredicate(blockId: string, generation: PredicateGeneration): unknown {
  if (generation === 'v26_3') {
    return {
      type: 'minecraft:match_block',
      blocks: blockId,
    };
  }
  // 1.21.6 - 26.2: タグ指定(#付き)は location_check、単一ブロックは block_state_property を使用
  if (blockId.startsWith('#')) {
    return [
      {
        condition: 'minecraft:location_check',
        predicate: {
          block: {
            blocks: blockId,
          },
        },
      },
    ];
  }
  return [
    {
      condition: 'minecraft:block_state_property',
      block: blockId,
    },
  ];
}

/**
 * 宣言的条件テンプレート（ConditionTemplate）をターゲット世代の Minecraft Criterion JSON へ変換します。
 */
export function compileCondition(
  cond: ConditionTemplate,
  generation: PredicateGeneration,
): CompiledCriterion {
  switch (cond.kind) {
    case 'obtain_item': {
      const itemCond: Record<string, unknown> = { items: cond.item };
      if (cond.minCount !== undefined && cond.minCount > 1) {
        itemCond.count = { min: cond.minCount };
      }
      return {
        trigger: 'minecraft:inventory_changed',
        conditions: {
          items: [itemCond],
        },
      };
    }

    case 'kill_entity':
      return {
        trigger: 'minecraft:player_killed_entity',
        conditions: {
          entity: buildEntityTypePredicate(cond.entity, generation),
        },
      };

    case 'visit_biome':
      return {
        trigger: 'minecraft:location',
        conditions: {
          player: buildBiomeLocationPredicate(cond.biome, generation),
        },
      };

    case 'consume_item':
      return {
        trigger: 'minecraft:consume_item',
        conditions: {
          item: {
            items: cond.item,
          },
        },
      };

    case 'place_block':
      return {
        trigger: 'minecraft:placed_block',
        conditions: {
          location: buildPlacedBlockPredicate(cond.block, generation),
        },
      };

    case 'change_dimension':
      return {
        trigger: 'minecraft:changed_dimension',
        conditions: {
          to: cond.toDimension,
        },
      };

    case 'craft_recipe':
      return {
        trigger: 'minecraft:recipe_crafted',
        conditions:
          generation === 'v26_3'
            ? { recipes: cond.recipe }
            : { recipe_id: cond.recipe },
      };

    case 'villager_trade':
      return cond.item
        ? {
            trigger: 'minecraft:villager_trade',
            conditions: {
              item: { items: cond.item },
            },
          }
        : {
            trigger: 'minecraft:villager_trade',
          };

    case 'breed_animal':
      return cond.entity
        ? {
            trigger: 'minecraft:bred_animals',
            conditions: {
              child: buildEntityTypePredicate(cond.entity, generation),
            },
          }
        : {
            trigger: 'minecraft:bred_animals',
          };

    case 'tame_animal':
      return cond.entity
        ? {
            trigger: 'minecraft:tame_animal',
            conditions: {
              entity: buildEntityTypePredicate(cond.entity, generation),
            },
          }
        : {
            trigger: 'minecraft:tame_animal',
          };

    case 'impossible':
      return {
        trigger: 'minecraft:impossible',
      };

    case 'raw':
      return cond.conditions
        ? {
            trigger: cond.trigger,
            conditions: cond.conditions,
          }
        : {
            trigger: cond.trigger,
          };
  }
}

/**
 * オリジナル進捗タブのルート進捗 JSON（data/<ns>/advancement/custom/<tabId>/root.json）を生成します。
 */
export function compileCustomTabRoot(tab: CustomTab): CompiledAdvancementJson {
  return {
    display: {
      icon: { id: tab.icon },
      title: { text: tab.title },
      description: { text: tab.description },
      background: tab.background,
      frame: 'task',
      show_toast: false,
      announce_to_chat: false,
      hidden: false,
    },
    criteria: {
      auto_unlock: {
        trigger: 'minecraft:tick',
      },
    },
  };
}

/**
 * 個別のオリジナル進捗ノードを Minecraft Advancement JSON へコンパイルします。
 * 達成時即時検知のため rewards.function を自動接続します。
 */
export function compileCustomAdvancement(
  node: CustomAdvancementNode,
  tabId: string,
  namespace: string,
  version: SupportedMinecraftVersion,
): CompiledAdvancementJson {
  const profile = getVersionProfile(version);
  const parent =
    node.parentId === 'root'
      ? `${namespace}:custom/${tabId}/root`
      : `${namespace}:custom/${tabId}/${node.parentId}`;

  const criteria: Record<string, CompiledCriterion> = {};
  const keys: string[] = [];
  for (const cond of node.criteria) {
    criteria[cond.key] = compileCondition(cond, profile.predicateGeneration);
    keys.push(cond.key);
  }

  let requirements: string[][];
  if (node.requirementMode === 'any') {
    requirements = [keys];
  } else if (node.requirementMode === 'custom' && node.requirements) {
    requirements = node.requirements;
  } else {
    requirements = keys.map((k) => [k]);
  }

  const rewards: { experience?: number; function: string } = {
    function: `${namespace}:track/custom/${tabId}/${node.id}`,
  };
  if (node.rewards?.experience !== undefined && node.rewards.experience > 0) {
    rewards.experience = node.rewards.experience;
  }

  return {
    parent,
    display: {
      icon: { id: node.icon },
      title: { text: node.title },
      description: { text: node.description },
      frame: node.frame,
      show_toast: node.showToast,
      announce_to_chat: node.announceToChat,
      hidden: node.hidden,
    },
    criteria,
    requirements,
    rewards,
  };
}
