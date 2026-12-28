package com.receiptsfromthefuture;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Pure price comparison rules for the trade-off machine. */
public class TradeOffCalculator {
    private static final int MAX_COMPARISONS = 3;
    private static final int MAX_NAME_LENGTH = 24;
    private static final int MAX_ID_LENGTH = 40;

    public List<TradeOffResult> calculate(TradeOffRequest request) {
        validateRequest(request);
        List<TradeOffResult> results = new ArrayList<>();
        for (TradeOffItemRequest comparison : request.comparisons()) {
            String name = comparison.name().trim();
            results.add(new TradeOffResult(comparison.id(), name, comparison.price(),
                    request.purchasePrice().divide(comparison.price(), 0, RoundingMode.DOWN)));
        }
        return List.copyOf(results);
    }

    private void validateRequest(TradeOffRequest request) {
        if (request == null) throw new IllegalArgumentException("Enter the purchase price and things to compare.");
        if (request.purchasePrice() == null) throw new IllegalArgumentException("Enter the purchase price.");
        if (request.purchasePrice().signum() <= 0) throw new IllegalArgumentException("Purchase price must be greater than zero.");
        if (request.comparisons() == null || request.comparisons().isEmpty())
            throw new IllegalArgumentException("Add at least one thing to compare.");
        if (request.comparisons().size() > MAX_COMPARISONS)
            throw new IllegalArgumentException("Compare up to three things at a time.");

        Set<String> ids = new HashSet<>();
        for (TradeOffItemRequest comparison : request.comparisons()) {
            if (comparison == null) throw new IllegalArgumentException("Complete each comparison.");
            if (comparison.id() == null || comparison.id().isBlank() || comparison.id().length() > MAX_ID_LENGTH)
                throw new IllegalArgumentException("Refresh the comparison and try again.");
            if (!ids.add(comparison.id())) throw new IllegalArgumentException("Each comparison needs a unique ID.");
            if (comparison.name() == null || comparison.name().isBlank())
                throw new IllegalArgumentException("Enter a name for each thing.");
            if (comparison.name().trim().length() > MAX_NAME_LENGTH)
                throw new IllegalArgumentException("Keep each thing name to 24 characters or fewer.");
            if (comparison.name().chars().anyMatch(Character::isISOControl))
                throw new IllegalArgumentException("Thing names cannot contain line breaks.");
            if (comparison.price() == null) throw new IllegalArgumentException("Enter a price for each thing.");
            if (comparison.price().signum() <= 0)
                throw new IllegalArgumentException("Each thing's price must be greater than zero.");
        }
    }
}
