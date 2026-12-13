// All amounts are integer USD cents. The first row is January.
export const fields = ["income","expenses","dues","giving","grants","town","shop","refund","operating","exhibits","foundation","escrow","bank","ytdNet"];
export function checkReport(input, prior) {
  const {year, months} = input;
  if (!Number.isInteger(year) || year < 2000 || year > 2100 ||
      !Array.isArray(months) || !months.length || months.length > 12) throw Error("Invalid period");
  if (prior && (prior.year !== year || months.length < prior.months.length)) throw Error("Shorter report");
  let net = 0;
  const clean = months.map((row, i) => {
    if (!row || fields.some(k => !Number.isSafeInteger(row[k]) || Math.abs(row[k]) > 1e12))
      throw Error("Invalid amount");
    const {income,expenses,dues,giving,grants,town,shop,refund,operating,exhibits,foundation,bank,ytdNet} = row;
    net += income - expenses;
    if (income !== dues+giving+grants+town+shop+refund || bank !== operating+exhibits+foundation || net !== ytdNet)
      throw Error("Totals differ");
    if (prior?.months[i] && fields.some(k => row[k] !== prior.months[i][k])) throw Error("Revision");
    return Object.fromEntries(fields.map(k => [k,row[k]]));
  });
  return { year, months: clean };
}
