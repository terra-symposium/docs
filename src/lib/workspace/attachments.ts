/**
 * src/lib/workspace/attachments.ts
 * Attachment categories and the shared active filter.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { atom } from 'nanostores';

// TYPES
import type { AttchType } from '../types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

export const ATTCH_TYPES = ['document', 'image', 'youtube', 'website', 'tsdocs', 'other'] as const;
// @terra-test-source docs.workspace.attachments.filter-defaults
export const $attachmentFilter = atom<AttchType[]>([...ATTCH_TYPES]);
