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
    void rejectsZeroAndNegativePurchaseOrComparisonPrices() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("0"), List.of(new TradeOffItemRequest("a", "boba run", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("-1"), List.of(new TradeOffItemRequest("a", "boba run", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "boba run", d("0"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "boba run", d("-7"))))));
    }

    @Test
    void rejectsMissingValuesAndMoreThanThreeComparisons() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(null));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(null, List.of(new TradeOffItemRequest("a", "boba run", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "", d("7"))))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(new TradeOffItemRequest("a", "boba run", null)))));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new TradeOffRequest(d("200"), List.of(
                new TradeOffItemRequest("a", "boba run", d("7")),
                new TradeOffItemRequest("b", "movie ticket", d("12")),
                new TradeOffItemRequest("c", "burrito bowl", d("14")),
                new TradeOffItemRequest("d", "snack", d("3"))
        ))));
    }
}
