import { Insertable, Selectable, Updateable } from 'kysely'

import { SkillRegistryTable } from '@/infrastructure/database/schema'

export type SkillRegistry = Selectable<SkillRegistryTable>
export type NewSkillRegistry = Insertable<SkillRegistryTable>
export type SkillRegistryUpdate = Updateable<SkillRegistryTable>
