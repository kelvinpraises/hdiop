import { Insertable, Selectable, Updateable } from 'kysely'

import { BountyPortfoliosTable } from '@/infrastructure/database/schema'

export type BountyPortfolio = Selectable<BountyPortfoliosTable>
export type NewBountyPortfolio = Insertable<BountyPortfoliosTable>
export type BountyPortfolioUpdate = Updateable<BountyPortfoliosTable>
