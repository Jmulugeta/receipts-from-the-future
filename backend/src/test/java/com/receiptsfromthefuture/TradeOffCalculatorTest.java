package com.receiptsfromthefuture;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class TradeOffCalculatorTest {
    private final TradeOffCalculator calculator = new TradeOffCalculator();
    private static BigDecimal d(String value) { return new BigDecimal(value); }

    @Test
    void roundsDownAndReturnsZeroWhenOneThingCostsMore() {
        var results = calculator.calculate(new TradeOffRequest(d("200"), List.of(
                new TradeOffItemRequest("boba", "boba run", d("7")),
                new TradeOffItemRequest("movie", "movie ticket", d("250"))
        )));
        assertEquals(d("28"), results.get(0).count());
        assertEquals(d("0"), results.get(1).count());
    }

    @Test
    void comparesAllFiveStarterEverydayEquivalentsUsingEnteredPrices() {
        var results = calculator.calculate(new TradeOffRequest(d("200"), List.of(
                new TradeOffItemRequest("boba", "Boba purchases", d("7")),
                new TradeOffItemRequest("groceries", "Grocery trips", d("50")),
                new TradeOffItemRequest("gas", "Gas fill-ups", d("40")),
                new TradeOffItemRequest("movies", "Movie nights", d("18")),
                new TradeOffItemRequest("meals", "Restaurant meals", d("20"))
        )));
        assertEquals(List.of(d("28"), d("4"), d("5"), d("11"), d("10")),
                results.stream().map(TradeOffResult::count).toList());
    }

    @Test
    void decimalPricesKeepCurrencyPrecisionAndRoundQuantitiesDown() {
        var results = calculator.calculate(new TradeOffRequest(d("19.99"), List.of(
                new TradeOffItemRequest("boba", "boba purchases", d("7.00")),
                new TradeOffItemRequest("coffee", "coffee", d("3.50"))
        )));

        assertEquals(d("2"), results.get(0).count());
        assertEquals(d("5"), results.get(1).count());
        assertEquals(d("7.00"), results.get(0).price());
    }

    @Test
    void rejectsZeroAndNegativePurchaseOrComparisonPrices() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("0"), List.of(new TradeOffItemRequest("a", "boba run", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("-1"), List.of(new TradeOffItemRequest("a", "boba run", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "boba run", d("0"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "boba run", d("-7"))))));
    }

    @Test
    void rejectsMissingValuesAndMoreThanEightComparisons() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(null));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(null, List.of(new TradeOffItemRequest("a", "boba run", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "boba run", null)))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(
                new TradeOffItemRequest("a", "boba run", d("7")),
                new TradeOffItemRequest("b", "movie ticket", d("12")),
                new TradeOffItemRequest("c", "burrito bowl", d("14")),
                new TradeOffItemRequest("d", "snack", d("3")),
                new TradeOffItemRequest("e", "grocery trip", d("50")),
                new TradeOffItemRequest("f", "gas fill-up", d("40")),
                new TradeOffItemRequest("g", "restaurant meal", d("18")),
                new TradeOffItemRequest("h", "concert ticket", d("60")),
                new TradeOffItemRequest("i", "coffee run", d("6"))
        ))));
    }
}
