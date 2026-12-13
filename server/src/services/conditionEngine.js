/**
 * Resolve a dot-notation path (e.g. "order.amount") on an object.
 */
function getNestedValue(obj, path) {
  if (!path || typeof path !== 'string') {
    return { exists: false, value: undefined };
  }

  const parts = path.split('.');
  let current = obj;

  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object' || !(part in current)) {
      return { exists: false, value: undefined };
    }
    current = current[part];
  }

  return { exists: current !== undefined, value: current };
}

/**
 * Step 3: Evaluate a workflow condition against triggerData,
 * validating field existence, data types, and operator compatibility.
 */
function evaluateCondition(condition, triggerData) {
  if (!condition || !condition.enabled) {
    return {
      passed: true,
      skipped: true,
      reason: 'Condition is disabled; proceeding to actions.',
    };
  }

  const { field, operator, value: expectedValue } = condition;
  if (!field || !field.trim()) {
    throw new Error('Condition is enabled but no field is configured');
  }

  const { exists, value: actualValue } = getNestedValue(triggerData, field.trim());
  if (!exists) {
    throw new Error(`Missing required field "${field}" in triggerData`);
  }

  let passed = false;

  switch (operator) {
    case 'equals': {
      if (typeof actualValue === 'object' && actualValue !== null) {
        throw new Error(`Operator "equals" cannot compare object/array field "${field}"`);
      }
      passed = actualValue === expectedValue;
      break;
    }

    case 'notEquals': {
      if (typeof actualValue === 'object' && actualValue !== null) {
        throw new Error(`Operator "notEquals" cannot compare object/array field "${field}"`);
      }
      passed = actualValue !== expectedValue;
      break;
    }

    case 'greaterThan':
    case 'lessThan': {
      if (typeof actualValue !== 'number' || !Number.isFinite(actualValue)) {
        throw new Error(
          `Operator "${operator}" requires "${field}" to be a finite number (received ${typeof actualValue})`
        );
      }
      const expectedNum = Number(expectedValue);
      if (!Number.isFinite(expectedNum)) {
        throw new Error(`Operator "${operator}" requires a finite numeric expected value`);
      }
      passed = operator === 'greaterThan' ? actualValue > expectedNum : actualValue < expectedNum;
      break;
    }

    case 'contains': {
      if (typeof actualValue === 'string') {
        passed = actualValue.includes(String(expectedValue));
      } else if (Array.isArray(actualValue)) {
        passed = actualValue.includes(expectedValue);
      } else {
        throw new Error(
          `Operator "contains" requires "${field}" to be a string or array (received ${typeof actualValue})`
        );
      }
      break;
    }

    default:
      throw new Error(`Unsupported condition operator "${operator}"`);
  }

  return {
    passed,
    skipped: false,
    field,
    operator,
    actualValue,
    expectedValue,
    reason: passed
      ? `Condition passed (${field} ${operator} ${JSON.stringify(expectedValue)})`
      : `Condition evaluated false (${field}=${JSON.stringify(actualValue)} ${operator} ${JSON.stringify(expectedValue)})`,
  };
}

module.exports = {
  getNestedValue,
  evaluateCondition,
};
