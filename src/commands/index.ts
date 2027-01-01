import { author } from './author.ts';
import { broken } from './broken.ts';
import type { Command } from './command.ts';
import { faq } from './faq.ts';
import { help } from './help.ts';
import { invite } from './invite.ts';
import { messageTicket } from './message-ticket.ts';
import { mod } from './mod.ts';
import { ping } from './ping.ts';
import { release } from './release.ts';
import { search } from './search.ts';
import { stats } from './stats.ts';
import { ticket } from './ticket.ts';
import { updates } from './updates.ts';
import { watch } from './watch.ts';
import { welcome } from './welcome.ts';

export const commands: readonly Command[] = [help, faq, mod, author, updates, broken, watch, release, search, stats, ticket, messageTicket, invite, ping, welcome];
