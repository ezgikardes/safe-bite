import { describe, expect, it } from "vitest";
import { containsText, containsWord } from "../server/text.js";

describe("containsWord", () => {
  it.each([
    ["Zucker, SÜT tozu", "süt"],
    ["İNCİR, un", "incir"],
    ["ISPANAK", "ıspanak"],
    ["WEISSWEIN", "weißwein"],
    ["su\u0308t tozu", "süt"],
    ["Paprika (hot\n pepper), salt", "Hot Pepper"],
    ["Säuerungsmittel: E330.", "e330"],
  ])("B1 finds the whole word in %j", (text, word) => {
    expect(containsWord(text, word)).toBe(true);
  });

  it.each([
    ["Weizenmehl", "ei"],
    ["Tomatenmark", "tomaten"],
    ["Zucker", "süt"],
  ])("B2 does not find part of a word in %j", (text, word) => {
    expect(containsWord(text, word)).toBe(false);
  });

  it("B3 treats special characters in a trigger as plain text", () => {
    expect(containsWord("Zucker, Salz", "z.*")).toBe(false);
  });
});

describe("containsText", () => {
  it("B4 finds a part of the text, ignoring case and line breaks", () => {
    expect(containsText("Weizenmehl, TOMATEN\nMARK 20%", "Tomaten Mark")).toBe(true);
  });

  it("B5 does not accept missing or empty text", () => {
    expect(containsText("Weizenmehl", "Tomatenmark")).toBe(false);
    expect(containsText("Weizenmehl", "  ")).toBe(false);
  });
});

describe("split words", () => {
  it.each([
    ["getrockne- te Tomaten", "getrocknete Tomaten", true],
    ["Panier- mehl", "Panier-mehl", true],
    ["Obst- und Gemüsepulver", "Obst- und Gemüsepulver", true],
    ["getrockne- te Tomaten", "getrocknete Paprika", false],
  ])("B31 looks for a match in split text: %j contains %j", (text, part, expected) => {
    expect(containsText(text, part)).toBe(expected);
  });

  it.each([
    ["Paprika- pulver", "Paprikapulver", true],
    ["Paprika- pulver", "Paprika", true],
    ["Kokos- nussöl", "Kokosnuss", false],
  ])("B32 looks for a word in split text: %j has %j", (text, word, expected) => {
    expect(containsWord(text, word)).toBe(expected);
  });
});
