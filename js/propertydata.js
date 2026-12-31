export const marketRates = { danger: .8, regular: 1, busy: 1.2 };
export const deskFees = [[0, 0, 0], [8, 13, 18], [18, 28, 38]];
export const deskFee = (level, tier) => Number.isInteger(tier) && (level === 1 || level === 2) ? deskFees[level][tier] || 0 : 0;
export const shareDue = r => r.share && r.share.o === r.o && r.share.level === r.order ? deskFee(r.order, r.share.tier) : 0;
