// O(1) time, O(1) space — most efficient
// Uses the arithmetic series formula: 1 + 2 + ... + n = n*(n+1)/2
function sum_to_n_a(n: number): number {
    if (n <= 0) return 0;
    return (n * (n + 1)) / 2;
}
  
// O(n) time, O(1) space — simple and robust
// Iterative accumulation avoids recursion depth limits.
function sum_to_n_b(n: number): number {
    if (n <= 0) return 0;
    let sum = 0;
    for (let i = 1; i <= n; i++) {
      sum += i;
    }
    return sum;
}
  
// O(n) time, O(n) space — expressive but least efficient here
// Builds an array then reduces it. Useful when demonstrating functional style.
function sum_to_n_c(n: number): number {
    if (n <= 0) return 0;
    return Array.from({ length: n }, (_, i) => i + 1).reduce((acc, v) => acc + v, 0);
}
  
// Test run
console.log(sum_to_n_a(5)); 
console.log(sum_to_n_b(5)); 
console.log(sum_to_n_c(5)); 