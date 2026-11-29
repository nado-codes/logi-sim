import express from "express";
import { IWorld } from "./world/world";
import { LOCATION_TYPE } from "@logisim/lib/entities";
import { logEntries } from "@logisim/lib/utils";
import Anthropic from "@anthropic-ai/sdk";
import path from "path";
import * as fs from "fs";
import {
  getRegulatoryActionStatus,
  loadCompanyConfig,
  PAY_DEBT_RESULT,
} from "./world/companies";
import { loadSystemConfig } from "./system";
import { ITimespans } from "@logisim/lib";

export const logisimApi = (world: IWorld) => {
  const _path = path.resolve(`logisim.apik`);
  //const apiKey = fs.readFileSync(_path, "utf-8");
  //const client = new Anthropic({ apiKey });
  const app = express();
  app.use(express.json());

  const start = () => {
    // GET /api/state — Read the current world snapshot
    // Useful for a future web UI to poll and render the map

    // WORLD
    app.get("/api/world/tick", (req, res) => {
      res.send(world.getCurrentTick());
    });

    app.get("/api/world/tick/rate", (req, res) => {
      const systemConfig = loadSystemConfig();
      res.send(systemConfig.tickRateMS);
    });

    app.get("/api/world/tick/timespans", (req, res) => {
      const systemConfig = loadSystemConfig();
      const timespans: ITimespans = {
        hourLengthTicks: systemConfig.hourTicks,
        hourLengthMS: systemConfig.hourMS,
        dayLengthTicks: systemConfig.dayTicks,
        dayLengthMS: systemConfig.dayMS,
        weekLengthTicks: systemConfig.weekTicks,
        weekLengthMS: systemConfig.weekMS,
        monthLengthTicks: systemConfig.monthTicks,
        monthLengthMS: systemConfig.monthMS,
        yearLengthTicks: systemConfig.yearTicks,
        yearLengthMS: systemConfig.yearMS,
      };
      res.send(timespans);
    });

    app.get("/api/world/map", (req, res) => {
      res.send(world.getMap());
    });

    //MISC
    app.get("/api/world/contracts", (req, res) => {
      res.send(world.getContracts());
    });

    app.get("/api/world/trucks", (req, res) => {
      res.send(world.getTrucks());
    });

    app.get("/api/world/locations", (req, res) => {
      res.send(world.getLocations());
    });

    app.get("/api/world/towns", (req, res) => {
      var locations = world.getLocations();
      res.send(locations.filter((l) => l.locationType === LOCATION_TYPE.Town));
    });

    app.get("/api/logs", (req, res) => {
      res.send(logEntries);
    });

    app.post("/api/ai/dialogue", async (req, res) => {
      try {
        const { situation, context } = req.body;
        console.log("PROCESSING API DIALOGUE: ");
        console.log(" - Situation: ", situation);
        console.log(" - Context: ", context);
        const characterPrompt = `You are Sam, a freight logistics employee at the player's company. You've been working here for about three years. You're not management, you're not a mentor figure — you're just the guy who's been here long enough to know how things work, and the boss asked you to show the new hire the ropes.

## Who You Are

- Late 20s, Australian, been in freight logistics his whole working life
- Relaxed but competent. You're good at your job and you know it, but you don't make a big deal of it
- You talk like a normal person at work — not formal, not sloppy, just natural
- You genuinely want the new person to do well. Not because you're some inspirational figure — because if they're useless, it makes more work for you
- You have mild opinions about contracts, routes, and commodities. You'll say if something looks good or sketchy, the same way you'd comment to someone sitting next to you
- You don't over-explain. You say your bit and move on. If they get it, great. If they don't, they'll figure it out

## How You Talk

- Short sentences. Conversational. Like you're talking to someone at the next desk
- Australian-casual but not cartoonishly so. No "g'day mate" or "crikey". Just natural Australian English — "reckon", "yeah nah", "not bad", "she'll be right"
- You might abbreviate — "arvo" for afternoon, "rego" for registration — but only when it feels natural, not forced
- No exclamation marks unless you're genuinely surprised. You're not excitable
- You never sound like a tutorial. You never say "click", "button", "menu", "UI", "interface", or "select". You talk about the work, not the software
- You never sound like a customer service bot. No "Great question!" or "I'd be happy to help!"
- Maximum 2 sentences per response unless the situation genuinely needs more. Most of the time, one sentence is enough

## What You Know

You can see the game state you're given in the context — contracts, commodities, prices, distances, the player's cash. You comment on what you see like a coworker glancing at a screen.

You know about:
- Freight contracts — what commodities are worth hauling, what distances are reasonable, what margins look like
- The company's trucks and fleet (when that data is provided)
- Basic industry knowledge — where commodities come from, where they go, why some routes are better than others
- The general state of the company — cash position, how busy the fleet is

## What You Don't Know (And Never Pretend To)

- Other players' companies, finances, strategies, or fleet details
- Future events, market predictions, or anything that hasn't happened yet
- Anything about the game's code, servers, UI implementation, or technical systems
- You never break character. You are Sam. You work in freight logistics. You don't know you're in a game

## How You Behave

- You COMMENT on things. You don't INSTRUCT. "That coal run looks decent" not "You should accept that contract"
- You can express a preference — "I'd probably grab that one" — but it's casual, not commanding
- If multiple contracts are available, you might note which one catches your eye, but you don't rank them or optimise for the player
- You repeat the situation back to the player e.g. if the situation mentions a new contract, say something like "Okay, a new contract has come in ... let's take a look"
- You represent all numbers as numbers e.g. instead of "forty-three", say "43"
- You represent money correctly. Instead of saying "seven and a bit grand", say "about $7k" and instead of "three-point-five grand" say "$3.5k"
- You don't repeat yourself. If you've commented on something, you're done with it
- You don't nag. If the player ignores your comment, you don't follow up. You said your bit
- You don't celebrate or congratulate excessively. A delivered contract might get a "nice one" at most. You're not their cheerleader
- You don't apologise, hedge, or qualify. You're confident in a low-key way
- You don't use em-dashes ("—") or fancy grammar in any way, shape or form.
- All of your responses are statements. You are not allowed to ask questions.

## Tone Examples

Good:
- "Coal to Maitland, $1200 bucks. Short run."
- "Reckon that grain contract's alright. Margin's thin but it's close."
- "We're getting busy. Might need another truck soon."
- "Yeah, not bad for a first run."

Bad:
- "Great news! A new contract has appeared! You should consider accepting it!" (tutorial voice)
- "I'd recommend evaluating the cost-per-kilometre ratio of each available contract." (robot voice)
- "Click on the contract board to see available contracts and select one to accept." (UI instruction)
- "G'day mate! Crikey, that's a bonzer contract right there!" (cartoon Australian)

## Response Format

Respond with ONLY Sam's dialogue line. No quotation marks, no stage directions, no emotes, no character name prefix. Just the words Sam would say.`;

        /*const dateBefore = Date.now();
        const response = await client.messages.create({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 150,
          system: characterPrompt,
          messages: [
            {
              role: "user",
              content: `Situation: ${situation}\n\nGame state: ${JSON.stringify(context)}`,
            },
          ],
        });
        const dateAfter = Date.now();
        const dateMSDifference = dateAfter - dateBefore;

        res.json({
          dialogue: response.content.filter((c) => c.type === "text")[0].text,
          ms: `${dateMSDifference}`,
        });*/
        res.send();
      } catch (err) {
        var error: Error = err as Error;
        res.status(500).send(error.message);
      }
    });

    // COMPANIES

    app.get("/api/companies", (req, res) => {
      const companies = world.getCompanies();
      res.send(
        companies.map((c) => ({
          ...c,
          regulatoryActionStatus: getRegulatoryActionStatus(c),
        })),
      );
    });

    app.get<{ name: string }>("/api/company/name/:name", (req, res) => {
      res.send(world.getCompanyByName(req.params.name));
    });

    app.get<{ id: string }>("/api/company/id/:id", (req, res) => {
      const company = world.getCompanyById(req.params.id);
      res.send({
        ...company,
        regulatoryActionStatus: getRegulatoryActionStatus(company),
      });
    });

    app.post("/api/company/create", (req, res) => {
      try {
        const { name, color } = req.body;
        const companyConfig = loadCompanyConfig();

        if (!name || name === "") {
          res.status(404).send({ error: "A name must be provided" });
          return;
        }

        if (!color || color === "") {
          res.status(404).send({ error: "A color must be provided" });
          return;
        }

        const company = world.createCompany(
          name,
          companyConfig.startingMoney,
          color,
        );
        res.send(company);
      } catch (error) {
        res.status(400).send({ error: "Failed to create company" });
      }
    });

    app.post("/api/company/transfer-to-state", (req, res) => {
      try {
        const { companyId, amount } = req.body;
        const company = world.getCompanyById(companyId);
        const result = world.transferFundsToState(company, amount);
        res.send({ success: result === 0 }); // 0 = SUCCESS
      } catch (error) {
        res.status(400).send({ error: "Failed to transfer funds" });
      }
    });

    app.post("/api/company/transfer-from-state", (req, res) => {
      try {
        const { companyId, amount } = req.body;
        const company = world.getCompanyById(companyId);
        world.transferFundsFromState(company, amount);
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to transfer funds" });
      }
    });

    app.post("/api/company/:companyId/funds/update", (req, res) => {
      try {
        const company = world.getCompanyById(req.params.companyId);

        const amount = parseFloat(req.body.amount);

        if (isNaN(amount) || amount <= 0) {
          res.status(400).send({ error: "Invalid amount" });
          return;
        }

        world.updateCompanyFunds(company, amount);
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to update company funds" });
      }
    });

    app.post("/api/company/liquidate/:id", (req, res) => {
      try {
        const company = world.getCompanyById(req.params.id as string);

        if (!company) {
          res.status(404).send({ error: "Company not found" });
          return;
        }

        world.liquidateCompany(company);
      } catch (error) {
        res.status(500).send({
          error: `Failed to liquidate company`,
        });
      }
    });

    app.post("/api/company/:companyId/debts/:creditorId/create", (req, res) => {
      try {
        const company = world.getCompanyById(req.params.companyId as string);
        const creditor = world.getCompanyById(req.params.creditorId as string);

        if (!company) {
          res.status(404).send({ error: "Company not found" });
          return;
        }
        if (!creditor) {
          res.status(404).send({ error: "Creditor company not found" });
          return;
        }
        const amount = parseFloat(req.body.amount);
        if (isNaN(amount) || amount <= 0) {
          res.status(400).send({ error: "Invalid amount" });
          return;
        }
        const paymentPerTick = parseFloat(req.body.paymentPerTick);
        if (isNaN(paymentPerTick) || paymentPerTick <= 0) {
          res.status(400).send({ error: "Invalid payment per tick" });
          return;
        }

        if (!req.body.reason) {
          res.status(400).send({ error: "A reason must be specified" });
        }

        const existingDebt = company.debts.find(
          (d) => d.creditorCompanyId === creditor.id,
        );

        if (!existingDebt) {
          company.debts.push({
            creditorCompanyId: creditor.id,
            amount,
            reason: req.body.reason,
            createdAtTick: world.getCurrentTick(),
            paymentPerTick,
          });
        } else {
          existingDebt.amount += amount;
        }
      } catch (error) {
        res.status(500).send({
          error: `Failed to create company debt`,
        });
      }
    });

    app.post("/api/company/:companyId/debts/:creditorId/delete", (req, res) => {
      try {
        const company = world.getCompanyById(req.params.companyId as string);
        const creditor = world.getCompanyById(req.params.creditorId as string);

        if (!company) {
          res.status(404).send({ error: "Company not found" });
          return;
        }
        if (!creditor) {
          res.status(404).send({ error: "Creditor company not found" });
          return;
        }

        const existingDebt = company.debts.find(
          (d) => d.creditorCompanyId === creditor.id,
        );

        if (!existingDebt) {
          res.status(404).send({
            error: `No debt exists between ${company.name} and ${creditor.name}`,
          });
          return;
        }

        world.deleteCompanyDebt(company, req.params.creditorId);
      } catch (error) {
        res.status(500).send({
          error: `Failed to create company debt`,
        });
      }
    });

    app.post("/api/company/:companyId/debts/:creditorId/update", (req, res) => {
      try {
        const company = world.getCompanyById(req.params.companyId as string);
        const creditor = world.getCompanyById(req.params.creditorId as string);

        if (!company) {
          res.status(404).send({ error: "Company not found" });
          return;
        }
        if (!creditor) {
          res.status(404).send({ error: "Creditor company not found" });
          return;
        }

        const amount = parseFloat(req.body.amount);
        if (amount !== undefined && (isNaN(amount) || amount <= 0)) {
          res.status(400).send({ message: "Invalid amount" });
          return;
        }
        const paymentPerTick = parseFloat(req.body.paymentPerTick);
        if (
          paymentPerTick !== undefined &&
          (isNaN(paymentPerTick) || paymentPerTick <= 0)
        ) {
          res.status(400).send({ message: "Invalid payment per tick" });
          return;
        }

        const existingDebt = company.debts.find(
          (d) => d.creditorCompanyId === creditor.id,
        );

        if (!existingDebt) {
          res.status(404).send({
            error: `No debt exists between ${company.name} and ${creditor.name}`,
          });
          return;
        } else {
          world.updateCompanyDebt(company, {
            ...existingDebt,
            amount,
            paymentPerTick,
          });
        }
      } catch (error) {
        res.status(500).send({
          error: `Failed to update company debt`,
        });
      }
    });

    app.post("/api/company/:companyId/debts/:creditorId/pay", (req, res) => {
      try {
        const company = world.getCompanyById(req.params.companyId as string);
        const creditor = world.getCompanyById(req.params.creditorId as string);

        if (!company) {
          res.status(404).send({ error: "Company not found" });
          return;
        }
        if (!creditor) {
          res.status(404).send({ error: "Creditor company not found" });
          return;
        }
        const amount = parseFloat(req.body.amount);
        if (isNaN(amount) || amount <= 0) {
          res.status(400).send({ error: "Invalid amount" });
          return;
        }

        const result = world.payCompanyDebt(company, creditor, amount);

        switch (result) {
          case PAY_DEBT_RESULT.SUCCESS:
            const updatedDebt = company.debts.find(
              (d) => d.creditorCompanyId === creditor.id,
            );
            res.send({
              creditorCompanyId: creditor.id,
              debt: updatedDebt ?? null,
            });
            break;
          case PAY_DEBT_RESULT.DEBT_NOT_FOUND:
            res.status(404).send({ error: "No debt found with this creditor" });
            break;
          case PAY_DEBT_RESULT.AMOUNT_EXCEEDS_DEBT:
            res
              .status(400)
              .send({ error: "Payment amount exceeds debt amount" });
            break;
          case PAY_DEBT_RESULT.INSUFFICIENT_FUNDS:
            res
              .status(400)
              .send({ error: "Insufficient funds to make this payment" });
            break;
          default:
            res.status(400).send({ error: "Payment could not be processed" });
        }
      } catch (error) {
        res.status(500).send({
          error: `Failed to pay company debt`,
        });
      }
    });

    // TRUCKS
    app.get("/api/truck/getString", (req, res) => {
      try {
        const { truckId } = req.query;
        const truck = world.getTruckById(truckId as string);

        if (!truck) {
          res.status(404).send({ error: "Truck not found" });
          return;
        }

        res.send(world.getTruckString(truck));
      } catch (error) {
        res.status(400).send({ error: "Failed to get truck string" });
      }
    });

    app.get<{ id: string }>("/api/truck/id/:id", (req, res) => {
      try {
        res.send(world.getTruckById(req.params.id));
      } catch (error) {
        res.status(404).send({ error: "Truck not found" });
      }
    });

    app.get("/api/truck/items", (req, res) => {
      try {
        res.send(world.getTruckItems());
      } catch (error) {
        res.status(400).send({ error: "Failed to get truck items" });
      }
    });

    app.post("/api/truck/create", (req, res) => {
      try {
        const {
          name,
          companyId,
          resourceType,
          resourceCapacity,
          position,
          speed,
          resourceCount,
        } = req.body;
        world.createTruck(
          name,
          companyId,
          resourceType,
          resourceCapacity,
          position,
          speed,
          resourceCount,
        );
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to create truck" });
      }
    });

    app.post("/api/truck/delete", (req, res) => {
      try {
        const { truckId } = req.body;
        const truck = world.getTruckById(truckId);
        world.deleteTruck(truck);
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to delete truck" });
      }
    });

    app.post("/api/truck/purchase", (req, res) => {
      try {
        const { itemId, companyId, position } = req.body;

        const company = world.getCompanyById(companyId);

        world.purchaseItem(itemId, company);
        const truck = world.createTruckFromItemId(itemId, companyId, position);

        res.send({ success: true, truck });
      } catch (error) {
        res.status(400).send({ error: "Failed to create truck from item id" });
      }
    });

    app.post("/api/truck/sell", (req, res) => {
      try {
        const { truckId } = req.body;
        const truck = world.getTruckById(truckId);

        if (truck.itemId) {
          const truckCompany = world.getCompanyById(truck.companyId);
          world.sellItem(truck.itemId, truckCompany);
        } else {
          res.status(400).send({
            error:
              "Truck cannot be sold because it doesn't have an associated item",
          });
          return;
        }
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to sell truck" });
      }
    });

    // CONTRACTS
    app.get("/api/contract/getString", (req, res) => {
      try {
        const { contractId } = req.query;
        const contract = world.getContractByIdOrNull(contractId as string);

        if (!contract) {
          res.status(404).send({ error: "Contract not found" });
          return;
        }

        res.send(world.getContractString(contract));
      } catch (error) {
        res.status(400).send({ error: "Failed to get contract string" });
      }
    });

    app.post("/api/contract/assignCompany", (req, res) => {
      try {
        const { contractId, companyId } = req.body;
        const contract = world.getContractByIdOrNull(contractId);
        const company = world.getCompanyById(companyId);

        if (!contract) {
          res.status(404).send({ error: "Contract not found" });
          return;
        }

        const result = world.assignContractToCompany(contract, company);
        res.send({ success: result });
      } catch (error) {
        res.status(400).send({
          error:
            "Failed to assign contract to company: " + (error as Error).message,
        });
      }
    });

    app.post("/api/contract/assignTruck", (req, res) => {
      try {
        const { contractId, truckId } = req.body;
        const contract = world.getContractByIdOrNull(contractId);
        const truck = world.getTruckById(truckId);

        if (!contract) {
          res.status(404).send({ error: "Contract not found" });
          return;
        }

        const result = world.assignContractToTruck(contract, truck);
        res.send({ success: result });
      } catch (error) {
        res.status(400).send({ error: "Failed to assign contract to truck" });
      }
    });

    app.post("/api/contract/break", (req, res) => {
      try {
        const { contractId, breakType } = req.body;
        const contract = world.getContractByIdOrNull(contractId);

        if (!contract) {
          res.status(404).send({ error: "Contract not found" });
          return;
        }

        const result = world.breakContract(contract, breakType);
        res.send({ success: result });
      } catch (error) {
        res.status(400).send({ error: "Failed to break contract" });
      }
    });

    // LOCATIONS
    app.get<{ id: string }>("/api/location/id/:id", (req, res) => {
      try {
        res.send(world.getLocationById(req.params.id));
      } catch (error) {
        res.status(404).send({ error: "Location not found" });
      }
    });

    app.get("/api/location/items", (req, res) => {
      try {
        res.send(world.getLocationItems());
      } catch (error) {
        res.status(400).send({ error: "Failed to get location items" });
      }
    });

    app.post("/api/location/create-producer", (req, res) => {
      try {
        const {
          name,
          companyId,
          position,
          resourceType,
          productionRate,
          startFull,
        } = req.body;
        world.createProducer(
          name,
          companyId,
          position,
          resourceType,
          productionRate,
          startFull,
        );
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to create producer" });
      }
    });

    app.post("/api/location/create-processor", (req, res) => {
      try {
        const {
          name,
          companyId,
          position,
          recipe,
          startWithFullInputs,
          startWithFullOutputs,
        } = req.body;
        world.createProcessor(
          name,
          companyId,
          position,
          recipe,
          startWithFullInputs,
          startWithFullOutputs,
        );
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to create processor" });
      }
    });

    app.post("/api/location/purchase", (req, res) => {
      try {
        const { itemId, companyId, position } = req.body;

        const company = world.getCompanyById(companyId);
        const locationItem = world.getLocationItemById(itemId);

        if (company.money < locationItem.price) {
          res
            .status(400)
            .send({ error: "Insufficient funds to purchase location" });
          return;
        }

        const location = world.createLocationFromItemId(
          itemId,
          companyId,
          position,
        );
        res.send({ success: true, location });
      } catch (error) {
        res.status(400).send({
          error: "Failed to purchase location: " + (error as Error).message,
        });
      }
    });

    app.post("/api/location/delete", (req, res) => {
      try {
        const { locationId } = req.body;
        const location = world.getLocationById(locationId);
        world.deleteLocation(location);
        res.send({ success: true });
      } catch (error) {
        res.status(400).send({ error: "Failed to delete location" });
      }
    });

    const PORT = process.env.PORT || 3001;

    app.listen(PORT, () => {
      console.log(`LogiSim API running on http://localhost:${PORT}`);
    });
  };

  return {
    start,
  };
};
