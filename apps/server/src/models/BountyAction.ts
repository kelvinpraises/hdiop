import { Insertable, Selectable, Updateable } from 'kysely'

import { BountyActionsTable } from '@/infrastructure/database/schema'

export type BountyAction = Selectable<BountyActionsTable>
export type NewBountyAction = Insertable<BountyActionsTable>
export type BountyActionUpdate = Updateable<BountyActionsTable>
