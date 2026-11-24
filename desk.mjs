export function deliveryCancelled(delivery, scenario, cancelled) {
  if (!cancelled || delivery.supplier !== scenario.supplier || delivery.status !== "scheduled") return false;
  const outageStart = Date.parse(scenario.start + "T00:00Z");
  const dispatchDay = Date.parse(delivery.dispatch.slice(0, 10) + "T00:00Z");
  const daysSinceStart = (dispatchDay - outageStart) / 86400000;
  return daysSinceStart >= 0 && daysSinceStart < scenario.days;
}

export function pickupBoard(scenario, cancelled) {
  const stock = new Map(scenario.locations.map(location => [location.id, location.stock]));
  const deliveries = scenario.deliveries.filter(delivery => !deliveryCancelled(delivery, scenario, cancelled));
  const deliveriesByTime = [...deliveries].sort((a, b) => a.eta.localeCompare(b.eta));
  const orders = [...scenario.orders].sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
  let receipt = 0;

  return orders.map(order => {
    while (receipt < deliveriesByTime.length && deliveriesByTime[receipt].eta <= order.due) {
      const delivery = deliveriesByTime[receipt++];
      stock.set(delivery.location, stock.get(delivery.location) + delivery.units);
    }
    const available = stock.get(order.location);
    const atRisk = available < order.units;
    if (!atRisk) stock.set(order.location, available - order.units);
    return { ...order, atRisk };
  });
}

const date = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const when = timestamp => date.format(new Date(timestamp + "+05:30"));

function node(tag, content, className) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

function render(scenario, cancelled) {
  const byId = new Map(scenario.locations.map(location => [location.id, location.name]));
  const board = pickupBoard(scenario, cancelled);
  const atRisk = board.filter(order => order.atRisk);
  const notice = document.querySelector("#notice");
  const first = atRisk[0];
  const prefix = cancelled
    ? scenario.supplier + " suspended dispatch for " + scenario.days + " days from " + when(scenario.start + "T00:00").split(",")[0] + ". "
    : scenario.supplier + " deliveries expected. ";
  notice.textContent = prefix + (first
    ? atRisk.length + " of " + board.length + " pickups at risk. First affected: " + byId.get(first.location) + ", " + when(first.due) + "."
    : board.length + " pickups covered.");
  notice.classList.toggle("alert", atRisk.length > 0);

  const rows = board.map(order => {
    const row = document.createElement("tr");
    const status = node("td", order.atRisk ? "At risk" : "Covered", order.atRisk ? "badge risk" : "badge");
    row.append(node("td", order.id), node("td", byId.get(order.location)),
      node("td", when(order.due)), node("td", order.units), status);
    return row;
  });
  document.querySelector("#orders").replaceChildren(...rows);

  document.querySelector("#deliveries").replaceChildren(...scenario.deliveries.map(delivery => {
    const item = document.createElement("li");
    const held = deliveryCancelled(delivery, scenario, cancelled);
    item.append(node("strong", delivery.id + " · " + byId.get(delivery.location)),
      node("span", delivery.units + " units · " + when(delivery.eta) + (held ? " · Cancelled" : " · " + delivery.status)));
    return item;
  }));
}

async function start() {
  const notice = document.querySelector("#notice");
  try {
    const response = await fetch("./data/pickups.json", {cache: "no-store"});
    if (!response.ok) throw new Error("Could not read data/pickups.json.");
    const scenario = await response.json();
    const byId = new Map(scenario.locations.map(location => [location.id, location.name]));
    document.querySelector("#scenario").textContent = scenario.name;
    document.querySelector("#product").textContent = scenario.product;
    document.querySelector("#budget").textContent = money.format(scenario.budget) + " recovery budget";
    document.querySelector("#stock").replaceChildren(...scenario.locations.map(location => {
      const item = document.createElement("li");
      item.append(node("span", location.name), node("strong", location.stock));
      return item;
    }));
    document.querySelector("#quotes").replaceChildren(...scenario.quotes.map(quote => {
      const item = document.createElement("li");
      const summary = quote.capacity + " units total · " + money.format(quote.costPerUnit) + "/unit · " + when(quote.eta);
      item.append(node("strong", quote.id + " · " + (byId.get(quote.source) ?? quote.source)),
        node("span", quote.kind + " · can split across " + quote.destinations.map(id => byId.get(id)).join(" and ")),
        node("span", summary));
      return item;
    }));

    let cancelled = false;
    const button = document.querySelector("#cancel");
    render(scenario, cancelled);
    button.disabled = false;
    button.addEventListener("click", () => {
      cancelled = !cancelled;
      render(scenario, cancelled);
      button.textContent = cancelled ? "Reset supplier status" : "Record supplier cancellation";
    });
  } catch (error) {
    notice.textContent = "Pickup data did not load. Check data/pickups.json and start the server from this folder.";
    notice.classList.add("alert");
    console.error(error);
  }
}

if (typeof document !== "undefined") start();
