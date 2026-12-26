import { CHRISTMAS_TREE_PATH } from '@/lib/seasonal/christmas';

export interface MenuItem {
  id: number;
  name: string;
  routerLink: string;
  /** Shown only for part of the year; gets a small marker in the nav. */
  seasonal?: boolean;
}

export const menuData: MenuItem[] = [
  { id: 1, name: 'HOME',     routerLink: '/'        },
  { id: 2, name: 'PROJECTS', routerLink: '/projects'        },
  { id: 3, name: 'GAMES',    routerLink: '/projects/roblox' },
  { id: 4, name: 'BLOG',     routerLink: '/blog'            },
  { id: 5, name: 'RESUME',   routerLink: '/resume'          },
  { id: 6, name: 'CONTACT',  routerLink: '/contact'         },
];

/** Joins the menu after GAMES during the Christmas season (see useChristmasSeason). */
export const christmasMenuItem: MenuItem = {
  id: 100, name: 'CHRISTMAS', routerLink: CHRISTMAS_TREE_PATH, seasonal: true,
};

export function seasonalMenu(inChristmasSeason: boolean): MenuItem[] {
  if (!inChristmasSeason) return menuData;
  const at = menuData.findIndex((item) => item.name === 'GAMES') + 1;
  return [...menuData.slice(0, at), christmasMenuItem, ...menuData.slice(at)];
}
